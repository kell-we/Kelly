/**
 * Overview dashboard numbers. Every number comes from the same rows and rules as the lists it links to
 * (lib/requests + lib/stats), so the Overview always agrees with the Inbox and Escalated.
 *
 * Privacy (Ecomdy): only Ecomdy's own Inbox requests and partner requests escalated to Ecomdy. Nothing else.
 * Week = Monday 00:00 to Sunday, on the working clock (UTC+7), like "Solved this week".
 */
import { api } from "@shared/api";
import type { Agent, Conversation, ID, Partner } from "@shared/types";
import { me } from "./me";
import { isActiveMember } from "./settings";
import { unansweredThisWeek } from "./library";
import { byReplyDue, inInbox, inTab, isEscalatedToEcomdy, toRow, whyEscalated, type InboxRow } from "./requests";
import { avgFirstReply, inStat, solvedTimes, type StatId } from "./stats";
import { appealsFor, runAutoEscalation, withLocal } from "./store";
import { startOfWeek } from "./time";

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export interface ListRow { id: ID; name: string; count: number; note: string }
export interface Workload { agent: Agent; open: number; late: number }
/** A late or due-today request for "Needs attention". */
export interface AttentionRow { row: InboxRow; partnerName: string | null; canAssign: boolean }

/** At most this many rows in "Needs attention" (so the page fits; "See all" has the rest). */
const ATTENTION_MAX = 5;

export interface OverviewData {
  /** Banner mini stats: [Late now, Due today] (partner) or [Late escalations, Unassigned] (Ecomdy). */
  mini: { stat: StatId; label: string; value: number }[];
  /** Column 1: products by new requests this week (partner) or partners by open escalations (Ecomdy). */
  list: ListRow[];
  /** New requests per day, Mon–Sun. null = that day hasn't come yet. */
  week: (number | null)[];
  /** Requests solved per day, Mon–Sun. null = that day hasn't come yet. */
  solvedWeek: (number | null)[];
  tiles: { label: string; value: string | number }[];
  team: Workload[];
  /** Late first (most late on top, like the Inbox), then due today. At most 5. */
  attention: AttentionRow[];
  /** All late + due-today requests (the count next to the title). */
  attentionTotal: number;
  /** Partner: this week's questions the chatbot couldn't answer (Answer library). Ecomdy: null (no count, link only). */
  missed: number | null;
  /** Partner: the Inbox's Unassigned tab. Ecomdy: unassigned escalations. */
  unassigned: number;
}

type Viewer = typeof me;

/** Index 0–6 (Mon–Sun) of this week's day the moment falls on; -1 if it's not this week. */
function dayOfThisWeek(at: string, now: Date): number {
  const i = Math.floor((new Date(at).getTime() - startOfWeek(now).getTime()) / 86400_000);
  return i >= 0 && i < 7 ? i : -1;
}

function perDay(times: string[], now: Date): (number | null)[] {
  const today = dayOfThisWeek(now.toISOString(), now);
  const counts = WEEK_DAYS.map((_, i) => (i <= today ? 0 : null));
  for (const t of times) {
    const i = dayOfThisWeek(t, now);
    if (i >= 0 && counts[i] !== null) counts[i]!++;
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
  const solvedOn = (rows: InboxRow[]) => rows.flatMap((r) => (r.done && solved.get(r.id) ? [solved.get(r.id)!.toISOString()] : []));
  const needsAttention = (rows: InboxRow[]) =>
    rows.filter((r) => inStat(r, "late", null, now) || inStat(r, "today", null, now)).sort(byReplyDue);

  const inboxConvs = conversations.filter((c) => inInbox(viewer, c));
  const inboxRows = inboxConvs.map((c) => toRow(viewer, c, data));

  if (viewer.side === "partner") {
    // Products by requests that arrived this week (the Inbox's Product filter is what "View" opens).
    const byProduct = new Map<ID, ListRow>();
    inboxConvs.forEach((c, i) => {
      const r = inboxRows[i];
      if (!r.productKey || dayOfThisWeek(c.createdAt, now) < 0) return;
      const row = byProduct.get(r.productKey) ?? { id: r.productKey, name: r.productName, count: 0, note: "" };
      row.count++;
      byProduct.set(r.productKey, row);
    });
    const attention = needsAttention(inboxRows);
    const mostAsked = await api.listMostAsked(viewer);
    const list = [...byProduct.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 5)
      .map((r) => ({ ...r, note: `${r.count} new this week` }));
    return {
      mini: [
        { stat: "late", label: "Late now", value: count(inboxRows, "late") },
        { stat: "today", label: "Due today", value: count(inboxRows, "today") },
      ],
      list,
      week: perDay(inboxConvs.map((c) => c.createdAt), now),
      solvedWeek: perDay(solvedOn(inboxRows), now),
      tiles: [
        { label: "Solved this week", value: count(inboxRows, "solved") },
        { label: "Avg first reply", value: avgFirstReply(inboxConvs) },
      ],
      team: workload(inboxRows, team),
      attention: attention.slice(0, ATTENTION_MAX).map((row) => ({ row, partnerName: null, canAssign: row.canAssign })),
      attentionTotal: attention.length,
      missed: unansweredThisWeek(mostAsked).length,
      unassigned: inboxRows.filter((r) => inTab(r, "unassigned", viewer.agentId)).length,
    };
  }

  // Ecomdy: its own Inbox + partner requests escalated to it. Never any other partner request.
  const escConvs = conversations.filter(isEscalatedToEcomdy);
  const escRows = escConvs.map((c) => toRow(viewer, c, data));
  const list = partners
    .map((p: Partner) => {
      const open = escConvs.filter((c, i) => c.partnerId === p.id && !escRows[i].done).length;
      return { id: p.id, name: p.name, count: open, note: `${open} open escalation${open === 1 ? "" : "s"}` };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 5);
  const weekStart = startOfWeek(now).toISOString();
  const attention = needsAttention(escRows);
  const partnerName = (id: ID | null) => partners.find((p) => p.id === id)?.name ?? "—";
  return {
    mini: [
      { stat: "late", label: "Late escalations", value: count(escRows, "late") },
      { stat: "unassigned", label: "Unassigned", value: count(escRows, "unassigned") },
    ],
    list,
    // Own requests count when they arrive; escalated ones when they reached Ecomdy.
    week: perDay([...inboxConvs.map((c) => c.createdAt), ...escConvs.map((c: Conversation) => c.escalation!.at)], now),
    solvedWeek: perDay([...solvedOn(inboxRows), ...solvedOn(escRows)], now),
    tiles: [
      { label: "Solved this week", value: count(inboxRows, "solved") + count(escRows, "solved") },
      { label: "Auto: late this week", value: escConvs.filter((c) => whyEscalated(c) === "auto" && c.escalation!.at >= weekStart).length },
    ],
    // Ecomdy Inbox only, so "View" (the Inbox's Owner filter) shows the same requests.
    team: workload(inboxRows, team),
    // Same rule as the Escalated page's "Assign to me": nobody owns it and it isn't solved.
    attention: attention.slice(0, ATTENTION_MAX).map((row) => ({
      row, partnerName: partnerName(escConvs.find((c) => c.id === row.id)?.partnerId ?? null), canAssign: !row.assigneeId && !row.done,
    })),
    attentionTotal: attention.length,
    missed: null,
    unassigned: count(escRows, "unassigned"),
  };
}
