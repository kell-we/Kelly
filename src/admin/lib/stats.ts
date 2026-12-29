/**
 * Stat cards above the Inbox and Appeals lists. Same rules as the rows, so the numbers always match them:
 * - Late now:         open (not Solved) and past its reply deadline (the red rows).
 * - Due today:        open, not late, reply due before midnight tonight (UTC+7, the working clock).
 * - Assigned to you:  open and owned by the signed-in person (auto-assign or a team leader's reassign).
 *                     Replaced "Unassigned": every request has an owner from the start.
 * - Solved this week: Solved since Monday 00:00. Solved time = the same one the chat's "Solved" divider uses.
 * - Avg first reply:  created → first real staff reply ("Ask for more info" questions don't count), in working hours.
 * - Urgent:           open (not Solved) and Urgent (from the urgency rules, not from time). Overview only.
 * - Waiting for customer: a question went out and the customer hasn't answered (the clock is paused). Overview only.
 */
import type { Appeal, Conversation, ID } from "@shared/types";
import { chatEvents } from "./chatEvents";
import type { InboxRow } from "./requests";
import { me } from "./me";
import { isQuestion } from "./store";
import { businessHoursBetween, endOfToday, startOfWeek } from "./time";

export type StatId = "late" | "today" | "mine" | "solved" | "urgent" | "waiting";

export const statLabel: Record<StatId, string> = {
  late: "Late now",
  today: "Due today",
  mine: "Assigned to you",
  solved: "Solved this week",
  urgent: "Urgent",
  waiting: "Waiting for customer",
};

export const isStatId = (v: string | null, allowed: StatId[]): v is StatId => allowed.some((id) => id === v);

/** When it was solved (null if it isn't). */
export function solvedAt(c: Conversation, appeal: Appeal | null | undefined): Date | null {
  if (c.status !== "solved" && c.status !== "closed") return null;
  const at = chatEvents(c, appeal ?? null, true).filter((e) => e.kind === "solved").at(-1)?.at;
  return at ? new Date(at) : null;
}

/** Is this row counted by this card? What another team handles only counts once it's solved: nothing to do for the viewer before that. */
export function inStat(row: InboxRow, stat: StatId, solved: Date | null, now: Date): boolean {
  if (row.readOnly && stat !== "solved") return false;
  switch (stat) {
    case "late": return !row.done && row.overdue;
    case "today": return !row.done && !row.overdue && !!row.dueAt && row.dueAt < endOfToday(now);
    case "mine": return !row.done && row.ownerId === me.agentId;
    case "solved": return row.done && !!solved && solved >= startOfWeek(now);
    case "urgent": return !row.done && row.urgency === "urgent";
    case "waiting": return row.waiting;
  }
}

/** Working hours from created to the first real staff reply. null = no real reply yet. */
export function firstReplyHours(c: Conversation): number | null {
  const first = c.messages.find((m) => m.from === "team" && !isQuestion(c, m));
  return first ? businessHoursBetween(new Date(c.createdAt), new Date(first.sentAt)) : null;
}

/** Solved time per request id, worked out once per render. */
export function solvedTimes(conversations: Conversation[], appeals?: Map<ID, Appeal>): Map<ID, Date | null> {
  return new Map(conversations.map((c) => [c.id, solvedAt(c, c.appealId ? appeals?.get(c.appealId) : null)]));
}

// ---------- Notes under the stat tiles (empty when the data has nothing to say) ----------

/**
 * "Last week: 0 · All solved: 1" under "Solved this week". Last week = last Monday to this Monday (same solved time).
 * All solved = every solved row, whenever: the number on the "All solved" tab. So the card (this week only)
 * and the tab (any time) can differ, and the note says why.
 */
export function lastWeekNote(rows: InboxRow[], solved: Map<ID, Date | null>, now: Date): string {
  const end = startOfWeek(now);
  const start = new Date(end.getTime() - 7 * 86400_000);
  const n = rows.filter((r) => { const at = solved.get(r.id); return r.done && at && at >= start && at < end; }).length;
  return `Last week: ${n} · All solved: ${rows.filter((r) => r.done).length}`;
}
