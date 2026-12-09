/**
 * Stat cards above the Inbox and Escalated lists. Same rules as the rows, so the numbers always match them:
 * - Late now:         open (not Solved) and past its reply deadline (the red rows).
 * - Due today:        open, not late, reply due before midnight tonight (UTC+7, the working clock).
 * - Unassigned:       open with no owner (the rows with "Assign to me" on Escalated).
 * - Solved this week: Solved since Monday 00:00. Solved time = the same one the chat's "Solved" divider uses.
 * - Avg first reply:  created → first real staff reply ("Ask for more info" questions don't count), in working hours.
 */
import type { Appeal, Conversation, ID } from "@shared/types";
import { chatEvents } from "./chatEvents";
import type { InboxRow } from "./requests";
import { isQuestion } from "./store";
import { businessHoursBetween, endOfToday, startOfWeek } from "./time";

export type StatId = "late" | "today" | "unassigned" | "solved";

export const statLabel: Record<StatId, string> = {
  late: "Late now",
  today: "Due today",
  unassigned: "Unassigned",
  solved: "Solved this week",
};

export const isStatId = (v: string | null, allowed: StatId[]): v is StatId => allowed.some((id) => id === v);

/** When it was solved (null if it isn't). */
export function solvedAt(c: Conversation, appeal: Appeal | null | undefined): Date | null {
  if (c.status !== "solved" && c.status !== "closed") return null;
  const at = chatEvents(c, [], appeal ?? null, true).filter((e) => e.kind === "solved").at(-1)?.at;
  return at ? new Date(at) : null;
}

/** Is this row counted by this card? */
export function inStat(row: InboxRow, stat: StatId, solved: Date | null, now: Date): boolean {
  switch (stat) {
    case "late": return !row.done && row.overdue;
    case "today": return !row.done && !row.overdue && !!row.dueAt && row.dueAt < endOfToday(now);
    case "unassigned": return !row.done && !row.assigneeId;
    case "solved": return row.done && !!solved && solved >= startOfWeek(now);
  }
}

/** Working hours from created to the first real staff reply. null = no real reply yet. */
export function firstReplyHours(c: Conversation): number | null {
  const first = c.messages.find((m) => m.from === "team" && !isQuestion(c, m));
  return first ? businessHoursBetween(new Date(c.createdAt), new Date(first.sentAt)) : null;
}

/** Average of firstReplyHours over these requests, as "2h 10m" / "45m". "—" when none has a reply yet. */
export function avgFirstReply(conversations: Conversation[]): string {
  const hours = conversations.map(firstReplyHours).filter((h): h is number => h !== null);
  if (!hours.length) return "—";
  const minutes = Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** Solved time per request id, worked out once per render. */
export function solvedTimes(conversations: Conversation[], appeals?: Map<ID, Appeal>): Map<ID, Date | null> {
  return new Map(conversations.map((c) => [c.id, solvedAt(c, c.appealId ? appeals?.get(c.appealId) : null)]));
}
