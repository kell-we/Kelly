/**
 * Overview dashboard numbers. Every number comes from the same rows and rules as the lists it links to
 * (lib/requests + lib/stats), so the Overview always agrees with the Inbox and Escalated.
 *
 * Privacy (Ecomdy): only Ecomdy's own Inbox requests and partner requests escalated to Ecomdy. Nothing else.
 * Week (the chart) = Monday 00:00 to Sunday, on the working clock (UTC+7), like "Solved this week".
 */
import { api } from "@shared/api";
import type { Agent, ID } from "@shared/types";
import { me } from "./me";
import { isActiveMember } from "./settings";
import { byReplyDue, inInbox, inTab, isEscalatedToEcomdy, toRow, type InboxRow } from "./requests";
import { inStat, solvedTimes, statLabel, type StatId } from "./stats";
import { appealsFor, runAutoEscalation, withLocal } from "./store";
import { startOfWeek } from "./time";
import { urgencyRank } from "./urgencyRules";

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export interface Workload { agent: Agent; open: number; late: number }
/** One row of "Needs attention". */
export interface AttentionRow { row: InboxRow; partnerName: string | null }

/** At most this many rows in "Needs attention" ("See all" opens the full list in the same order). */
const ATTENTION_MAX = 8;

export interface OverviewData {
  /**
   * Banner mini stats: [Late now, Due today, Assigned to you] (partner) or [Late escalations, Assigned to you] (Ecomdy).
   * "Assigned to you" replaced "Unassigned": every request has an owner from the start (auto-assign).
   */
  mini: { stat: StatId; label: string; value: number }[];
  team: Workload[];
  /**
   * Open requests by urgency first (Urgent → Normal → Low), then most late first inside each group (then soonest
   * due, then no reply due). At most 8. Ecomdy: open escalated requests.
   */
  attention: AttentionRow[];
  /** For the title: "3 urgent · 4 normal": ALL open requests of that urgency in the list "See all" opens, not just the 8 shown. */
  urgentCount: number;
  normalCount: number;
  /** Partner: the Inbox's Mine tab. Ecomdy: escalations assigned to you (the Escalated page's card). */
  assignedToMe: number;
  /** Chart: requests per day, Mon–Sun. null = that day hasn't come yet. */
  week: (number | null)[];
  /** Chart: requests solved per day, Mon–Sun (null = not yet). Adds up to `solvedThisWeek`. */
  solvedWeek: (number | null)[];
  /** The same number as the Inbox's "Solved this week" tile (same rule), so the chart's Solved total can be checked. */
  solvedThisWeek: number;
}

type Viewer = typeof me;

/** Index 0–6 (Mon–Sun) of this week's day the moment falls on; -1 if it's not this week. */
function dayOfThisWeek(at: string, now: Date): number {
  const i = Math.floor((new Date(at).getTime() - startOfWeek(now).getTime()) / 86400_000);
  return i >= 0 && i < 7 ? i : -1;
}

/** How many of these moments fall on each day so far this week (later days: null). */
function perDay(times: string[], now: Date): (number | null)[] {
  const today = dayOfThisWeek(now.toISOString(), now);
  const counts: (number | null)[] = WEEK_DAYS.map((_, i) => (i <= today ? 0 : null));
  for (const t of times) {
    const i = dayOfThisWeek(t, now);
    if (i >= 0 && counts[i] !== null && t <= now.toISOString()) counts[i]!++;
  }
  return counts;
}

/** Open and late requests per active teammate, from rows this side's team owns. */
function workload(rows: InboxRow[], team: Agent[]): Workload[] {
  return team.filter(isActiveMember).map((agent) => {
    const mine = rows.filter((r) => r.ownerKey === agent.id && !r.done);
    return { agent, open: mine.length, late: mine.filter((r) => r.overdue).length };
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
  // Needs attention: urgency first, then most late first (byReplyDue: late on top, most late first, then soonest due).
  const byAttention = (a: InboxRow, b: InboxRow) => urgencyRank[a.urgency] - urgencyRank[b.urgency] || byReplyDue(a, b);
  const openByUrgency = (rows: InboxRow[]) => rows.filter((r) => !r.done).sort(byAttention).slice(0, ATTENTION_MAX);
  const openWith = (rows: InboxRow[], u: InboxRow["urgency"]) => rows.filter((r) => !r.done && r.urgency === u).length;

  const inboxConvs = conversations.filter((c) => inInbox(viewer, c));
  const inboxRows = inboxConvs.map((c) => toRow(viewer, c, data));

  if (viewer.side === "partner") {
    return {
      mini: [
        { stat: "late", label: "Late now", value: count(inboxRows, "late") },
        { stat: "today", label: "Due today", value: count(inboxRows, "today") },
        { stat: "mine", label: statLabel.mine, value: count(inboxRows, "mine") },
      ],
      team: workload(inboxRows, team),
      attention: openByUrgency(inboxRows).map((row) => ({ row, partnerName: null })),
      urgentCount: openWith(inboxRows, "urgent"),
      normalCount: openWith(inboxRows, "normal"),
      assignedToMe: inboxRows.filter((r) => inTab(r, "mine", viewer.agentId)).length,
      // New = requests that reached the Inbox each day (created); Solved = the same solved times as "Solved this week".
      week: perDay(inboxConvs.map((c) => c.createdAt), now),
      solvedWeek: perDay(solvedOn(inboxRows), now),
      solvedThisWeek: count(inboxRows, "solved"),
    };
  }

  // Ecomdy: partner requests escalated to it (Needs attention) + its own team's Inbox work (Team workload). Never any other partner request.
  const escConvs = conversations.filter(isEscalatedToEcomdy);
  const escRows = escConvs.map((c) => toRow(viewer, c, data));
  const partnerName = (id: ID | null) => partners.find((p) => p.id === id)?.name ?? "—";
  return {
    mini: [
      { stat: "late", label: "Late escalations", value: count(escRows, "late") },
      { stat: "mine", label: statLabel.mine, value: count(escRows, "mine") },
    ],
    // Ecomdy Inbox only, so "View" (the Inbox's Owner filter) shows the same requests.
    team: workload(inboxRows, team),
    attention: openByUrgency(escRows).map((row) => ({
      row, partnerName: partnerName(escConvs.find((c) => c.id === row.id)?.partnerId ?? null),
    })),
    urgentCount: openWith(escRows, "urgent"),
    normalCount: openWith(escRows, "normal"),
    assignedToMe: count(escRows, "mine"),
    // Own requests count the day they arrive; escalated ones the day they reached Ecomdy.
    week: perDay([...inboxConvs.map((c) => c.createdAt), ...escConvs.map((c) => c.escalation!.at)], now),
    solvedWeek: perDay([...solvedOn(inboxRows), ...solvedOn(escRows)], now),
    solvedThisWeek: count(inboxRows, "solved") + count(escRows, "solved"),
  };
}
