/**
 * Overview dashboard numbers. Every number comes from the same rows and rules as the lists it links to
 * (lib/requests + lib/stats), so the Overview always agrees with the Inbox and Escalated.
 *
 * Privacy (Ecomdy): only Ecomdy's own Inbox requests and partner requests escalated to Ecomdy. Nothing else.
 * Chart = the last 7 days (6 days ago → today) on the working clock (UTC+7): the real requests in the list, plus
 * lib/requestInfo chartExtras (requests that aren't in the sample list), so no day is empty.
 */
import { api } from "@shared/api";
import type { ID } from "@shared/types";
import { me } from "./me";
import { byUrgency, inInbox, isEscalatedToEcomdy, toRow, type InboxRow } from "./requests";
import { chartExtras } from "./requestInfo";
import { inStat, lastWeekNote, solvedTimes, type StatId } from "./stats";
import { appealsFor, runAutoEscalation, withLocal } from "./store";
import { endOfToday, startOfWeek } from "./time";

/** One row of "Needs attention". */
export interface AttentionRow { row: InboxRow; partnerName: string | null }

/** At most this many rows in "Needs attention" ("See all" opens the full list in the same order). */
const ATTENTION_MAX = 8;

export interface OverviewData {
  /**
   * The stat cards under the banner (the Urgent card uses `urgentCount`). Urgency comes from the rules (message context), never from time,
   * so there's no "late" or "due" card. Partner: the Inbox's rows. Ecomdy: escalated rows (Solved: both, like the chart).
   */
  cards: {
    waiting: number;
    mine: number;
    /** How many of "Assigned to you" are urgent (the card's footer). */
    mineUrgent: number;
    solved: number;
    /** "Last week: 4" (same solved time as "Solved this week"). */
    lastWeek: string;
  };
  /**
   * Open requests by urgency first (Urgent → Normal → Low), then oldest first inside each group (the Inbox's
   * default sort). At most 8. Ecomdy: open escalated requests.
   */
  attention: AttentionRow[];
  /**
   * ALL open urgent requests in the list "See all" opens (not just the 8 shown). The ONE urgent number:
   * the Urgent card, the banner line and the "Needs attention" title all show this.
   */
  urgentCount: number;
  /** How many of those urgent requests the signed-in person owns ("Y are yours" in the banner). */
  urgentMine: number;
  normalCount: number;
  /** Chart: the last 7 days, oldest first: day name ("Wed"), new requests, solved requests. */
  days: { label: string; new: number; solved: number }[];
}

type Viewer = typeof me;

const DAY = 86400_000;

/**
 * The last 7 days (oldest first), each with its real counts + the extras. Solved extras only before this
 * week's Monday, so Monday → today the Solved bars add up to the "Solved this week" card.
 */
function last7Days(newTimes: string[], solvedTimesList: string[], extras: { new: number[]; solved: number[] }, now: Date) {
  const end = endOfToday(now).getTime();
  const monday = startOfWeek(now).getTime();
  const nowIso = now.toISOString();
  return Array.from({ length: 7 }, (_, i) => {
    const from = end - (7 - i) * DAY;
    const inDay = (t: string) => t <= nowIso && new Date(t).getTime() >= from && new Date(t).getTime() < from + DAY;
    return {
      label: new Date(from + DAY / 2).toLocaleDateString("en-GB", { weekday: "short", timeZone: "Asia/Ho_Chi_Minh" }),
      new: newTimes.filter(inDay).length + (extras.new[i] ?? 0),
      solved: solvedTimesList.filter(inDay).length + (from < monday ? extras.solved[i] ?? 0 : 0),
    };
  });
}

export async function loadOverview(viewer: Viewer): Promise<OverviewData> {
  await runAutoEscalation();
  const [all, team, products, partners, targets] = await Promise.all([
    api.listConversations(viewer),
    api.listTeam(viewer),
    api.listProducts(),
    api.listPartners(),
    api.listReplyTimeTargets(viewer),
  ]);
  const conversations = all.map(withLocal);
  const appeals = await appealsFor(conversations);
  const data = { team, products, targets, appeals };
  const now = new Date();
  const solved = solvedTimes(conversations, appeals);
  const count = (rows: InboxRow[], stat: StatId) => rows.filter((r) => inStat(r, stat, solved.get(r.id) ?? null, now)).length;
  // Solved time per row, only for rows that count as solved (same rule as the tile).
  const solvedOn = (rows: InboxRow[]) => rows.flatMap((r) => (inStat(r, "solved", solved.get(r.id) ?? null, now) ? [solved.get(r.id)!.toISOString()] : []));
  // Needs attention: urgency first, then oldest first in each level (the Inbox's default sort). No time shown.
  const openByUrgency = (rows: InboxRow[]) => rows.filter((r) => !r.done).sort(byUrgency).slice(0, ATTENTION_MAX);
  const mineUrgent = (rows: InboxRow[]) => rows.filter((r) => inStat(r, "mine", null, now) && r.urgency === "urgent").length;
  const extras = chartExtras[viewer.side === "ecomdy" ? "ecomdy" : viewer.partnerId] ?? { new: [], solved: [] };
  const openWith = (rows: InboxRow[], u: InboxRow["urgency"]) => rows.filter((r) => !r.done && r.urgency === u).length;

  const inboxConvs = conversations.filter((c) => inInbox(viewer, c));
  const inboxRows = inboxConvs.map((c) => toRow(viewer, c, data));

  if (viewer.side === "partner") {
    return {
      cards: {
        waiting: count(inboxRows, "waiting"),
        mine: count(inboxRows, "mine"),
        mineUrgent: mineUrgent(inboxRows),
        solved: count(inboxRows, "solved"),
        lastWeek: lastWeekNote(inboxRows, solved, now),
      },
      attention: openByUrgency(inboxRows).map((row) => ({ row, partnerName: null })),
      urgentCount: openWith(inboxRows, "urgent"),
      urgentMine: mineUrgent(inboxRows),
      normalCount: openWith(inboxRows, "normal"),
      // New = requests that reached the Inbox each day (created); Solved = the same solved times as "Solved this week".
      days: last7Days(inboxConvs.map((c) => c.createdAt), solvedOn(inboxRows), extras, now),
    };
  }

  // Ecomdy: partner requests escalated to it (cards, Needs attention) + its own Inbox (Solved, chart). Never any other partner request.
  const escConvs = conversations.filter(isEscalatedToEcomdy);
  const escRows = escConvs.map((c) => toRow(viewer, c, data));
  const partnerName = (id: ID | null) => partners.find((p) => p.id === id)?.name ?? "—";
  return {
    cards: {
      waiting: count(escRows, "waiting"),
      mine: count(escRows, "mine"),
      mineUrgent: mineUrgent(escRows),
      solved: count(inboxRows, "solved") + count(escRows, "solved"),
      lastWeek: lastWeekNote([...inboxRows, ...escRows], solved, now),
    },
    attention: openByUrgency(escRows).map((row) => ({
      row, partnerName: partnerName(escConvs.find((c) => c.id === row.id)?.partnerId ?? null),
    })),
    urgentCount: openWith(escRows, "urgent"),
    urgentMine: mineUrgent(escRows),
    normalCount: openWith(escRows, "normal"),
    // Own requests count the day they arrive; escalated ones the day they reached Ecomdy.
    days: last7Days([...inboxConvs.map((c) => c.createdAt), ...escConvs.map((c) => c.escalation!.at)], [...solvedOn(inboxRows), ...solvedOn(escRows)], extras, now),
  };
}
