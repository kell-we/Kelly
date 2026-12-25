/**
 * Overview dashboard numbers. Every number comes from the same rows and rules as the lists it links to
 * (lib/requests + lib/stats), so the Overview always agrees with the Inbox and Escalated.
 *
 * Privacy (Ecomdy): only Ecomdy's own Inbox requests and partner requests escalated to Ecomdy. Nothing else.
 * Chart = this week, Monday to Sunday, on the working clock (UTC+7): the real requests in the list, plus
 * lib/requestInfo chartExtras (new requests that aren't in the sample list). Days after today stay empty.
 * Solved counts only the list, so the week's Solved total is the "Solved this week" card.
 */
import { api } from "./adminApi";
import type { ID } from "@shared/types";
import { me } from "./me";
import { inInbox, isEscalatedToEcomdy, toRow, type InboxRow } from "./requests";
import { chartExtras } from "./requestInfo";
import { inStat, lastWeekNote, solvedTimes, type StatId } from "./stats";
import { appealsFor, runAutoEscalation, withLocal } from "./store";
import { endOfToday, startOfWeek } from "./time";
import { urgencyRank } from "./urgencyRules";

/** One row of "Needs attention". */
export interface AttentionRow { row: InboxRow; partnerName: string | null }

/** At most this many rows in "Needs attention" ("See all" opens the full list in the same order). */
const ATTENTION_MAX = 8;

export interface OverviewData {
  /**
   * The stat cards under the banner (the Urgent card uses `urgentCount`). Urgency comes from the rules (message context), never from time,
   * so there's no "late" or "due" card. Partner: the Inbox's rows. Ecomdy: escalated rows only, the Escalated page's (Solved included).
   */
  cards: {
    waiting: number;
    mine: number;
    /** How many of "Assigned to you" are urgent (the card's footer). */
    mineUrgent: number;
    solved: number;
    /** "Last week: 4 · All solved: 9" (lib/stats lastWeekNote: last week, and every solved row whenever). */
    lastWeek: string;
  };
  /**
   * Open requests by urgency first (Urgent → Normal → Low), then most late first inside each group (byAttention).
   * At most 8. Ecomdy: open escalated requests.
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
  /** Chart: this week, Monday → Sunday (always 7). Days after today have no counts (future: true). */
  days: ChartDay[];
  /** "14–20 Dec" (or "28 Dec–3 Jan" across months). */
  weekRange: string;
}

export interface ChartDay {
  /** "Mon" */
  label: string;
  /** "14/12" */
  date: string;
  today: boolean;
  /** After today: no bars, no numbers, light grey label. */
  future: boolean;
  new: number;
  solved: number;
}

type Viewer = typeof me;

const DAY = 86400_000;

const TZ = "Asia/Ho_Chi_Minh";

/**
 * This week, Monday → Sunday, each with its real counts (up to now) + the new-request extras (Monday → today only).
 * No solved extras: the Solved bars add up to the "Solved this week" card (same rows, same solved times).
 */
function thisWeek(newTimes: string[], solvedTimesList: string[], extras: { new: number[] }, now: Date): ChartDay[] {
  const monday = startOfWeek(now).getTime();
  const todayStart = endOfToday(now).getTime() - DAY;
  const nowIso = now.toISOString();
  return Array.from({ length: 7 }, (_, i) => {
    const from = monday + i * DAY;
    const future = from > todayStart;
    const inDay = (t: string) => t <= nowIso && new Date(t).getTime() >= from && new Date(t).getTime() < from + DAY;
    const mid = new Date(from + DAY / 2);
    return {
      label: mid.toLocaleDateString("en-GB", { weekday: "short", timeZone: TZ }),
      date: mid.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", timeZone: TZ }),
      today: from === todayStart,
      future,
      new: future ? 0 : newTimes.filter(inDay).length + (extras.new[i] ?? 0),
      solved: future ? 0 : solvedTimesList.filter(inDay).length,
    };
  });
}

/** "14–20 Dec", or "28 Dec–3 Jan" when the week crosses a month. */
function weekRangeText(now: Date): string {
  const monday = new Date(startOfWeek(now).getTime() + DAY / 2);
  const sunday = new Date(monday.getTime() + 6 * DAY);
  const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", timeZone: TZ });
  const month = (d: Date) => d.toLocaleDateString("en-GB", { month: "short", timeZone: TZ });
  return month(monday) === month(sunday)
    ? `${day(monday)}–${day(sunday)} ${month(sunday)}`
    : `${day(monday)} ${month(monday)}–${day(sunday)} ${month(sunday)}`;
}

// ---------- Loaded during the welcome after sign-in, so the Overview opens already filled ----------
const viewerKey = (v: Viewer) => (v.side === "ecomdy" ? `ecomdy:${v.agentId}` : `partner:${v.partnerId}:${v.agentId}`);
let prefetched: { key: string; data: OverviewData } | null = null;

/** Start loading the Overview for this person (the welcome screen calls it). Resolves when the data is in. */
export function prefetchOverview(viewer: Viewer): Promise<void> {
  const key = viewerKey(viewer);
  prefetched = null;
  return loadOverview(viewer).then((data) => { prefetched = { key, data }; });
}
/** The prefetched data for this person, if any (read during the Overview's first render). */
export const peekPrefetchedOverview = (viewer: Viewer): OverviewData | null =>
  prefetched && prefetched.key === viewerKey(viewer) ? prefetched.data : null;
/** Used once: the Overview clears it after its first paint, so later visits load fresh. */
export const clearPrefetchedOverview = () => { prefetched = null; };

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
  // Needs attention: urgency first (so the "N urgent" header matches the top rows), then most late first, then
  // soonest due, then oldest first. Unlike the Inbox's sort, very late Normal rows don't jump above Urgent ones.
  const openByUrgency = (rows: InboxRow[]) => rows.filter((r) => !r.done).sort(byAttention).slice(0, ATTENTION_MAX);
  const mineUrgent = (rows: InboxRow[]) => rows.filter((r) => inStat(r, "mine", null, now) && r.urgency === "urgent").length;
  const extras = chartExtras[viewer.side === "ecomdy" ? "ecomdy" : viewer.partnerId] ?? { new: [] };
  const weekRange = weekRangeText(now);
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
      days: thisWeek(inboxConvs.map((c) => c.createdAt), solvedOn(inboxRows), extras, now),
      weekRange,
    };
  }

  // Ecomdy: partner requests escalated to it, for EVERY number (cards, Needs attention, chart), so they match the
  // Escalated page and the sidebar count: same rows, same rules. Never any other partner request.
  const escConvs = conversations.filter(isEscalatedToEcomdy);
  const escRows = escConvs.map((c) => toRow(viewer, c, data));
  const partnerName = (id: ID | null) => partners.find((p) => p.id === id)?.name ?? "—";
  return {
    cards: {
      waiting: count(escRows, "waiting"),
      mine: count(escRows, "mine"),
      mineUrgent: mineUrgent(escRows),
      solved: count(escRows, "solved"),
      lastWeek: lastWeekNote(escRows, solved, now),
    },
    attention: openByUrgency(escRows).map((row) => ({
      row, partnerName: partnerName(escConvs.find((c) => c.id === row.id)?.partnerId ?? null),
    })),
    urgentCount: openWith(escRows, "urgent"),
    urgentMine: mineUrgent(escRows),
    normalCount: openWith(escRows, "normal"),
    // New = the day each request reached Ecomdy; Solved = the same solved times as "Solved this week" (Escalated's Solved tab).
    days: thisWeek(escConvs.map((c) => c.escalation!.at), solvedOn(escRows), extras, now),
    weekRange,
  };
}

/**
 * "Needs attention" order: Urgent → Normal → Low; inside each level the most late first (the earliest due time is
 * the latest, as the working clock only grows), then those still due (soonest first), then no due time (Waiting),
 * then oldest first.
 */
export function byAttention(a: InboxRow, b: InboxRow): number {
  const rank = (r: InboxRow) => (!r.dueAt ? 2 : r.overdue ? 0 : 1);
  return urgencyRank[a.urgency] - urgencyRank[b.urgency]
    || rank(a) - rank(b)
    || (a.dueAt && b.dueAt ? a.dueAt.getTime() - b.dueAt.getTime() : 0)
    || a.createdAt.localeCompare(b.createdAt);
}
