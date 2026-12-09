/**
 * Stat cards above the Inbox and Escalated lists. Same rules as the rows, so the numbers always match them:
 * - Late now:         open (not Solved) and past its reply deadline (the red rows).
 * - Due today:        open, not late, reply due before midnight tonight (UTC+7, the working clock).
 * - Unassigned:       open with no owner (the rows with "Assign to me" on Escalated).
 * - Solved this week: Solved since Monday 00:00. Solved time = the same one the chat's "Solved" divider uses.
 * - Avg first reply:  created → first real staff reply ("Ask for more info" questions don't count), in working hours.
 */
import type { Appeal, Conversation, ID, ReplyTimeTarget } from "@shared/types";
import { chatEvents } from "./chatEvents";
import { byReplyDue, replyDueText, type InboxRow } from "./requests";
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

// ---------- Notes under the stat tiles (empty when the data has nothing to say) ----------

/** "Oldest 3h late": the most late of the late rows (same "Late by" as the list). */
export function oldestLateNote(rows: InboxRow[], now: Date): string | undefined {
  const r = rows.filter((x) => inStat(x, "late", null, now)).sort(byReplyDue)[0];
  return r ? `Oldest ${replyDueText(r, now).replace(/^Late by /, "")} late` : undefined;
}

/** "Next in 1h": the soonest of today's not-late rows (same "Due in" as the list). */
export function nextDueNote(rows: InboxRow[], now: Date): string | undefined {
  const r = rows.filter((x) => inStat(x, "today", null, now)).sort(byReplyDue)[0];
  return r ? `Next in ${replyDueText(r, now).replace(/^Due in /, "")}` : undefined;
}

/** "Last week: 4": solved from last Monday to this Monday (same solved time as "Solved this week"). */
export function lastWeekNote(rows: InboxRow[], solved: Map<ID, Date | null>, now: Date): string {
  const end = startOfWeek(now);
  const start = new Date(end.getTime() - 7 * 86400_000);
  const n = rows.filter((r) => { const at = solved.get(r.id); return r.done && at && at >= start && at < end; }).length;
  return `Last week: ${n}`;
}

/** "Target 4h", or "Target 4–24h" when Settings has different targets per topic. */
export function targetNote(targets: ReplyTimeTarget[]): string | undefined {
  const hours = targets.map((t) => t.businessHours);
  if (!hours.length) return undefined;
  const min = Math.min(...hours), max = Math.max(...hours);
  return min === max ? `Target ${min}h` : `Target ${min}–${max}h`;
}

const TZ = "Asia/Ho_Chi_Minh"; // the working clock (UTC+7)

/** "Since 09:05" (today) or "Since 8 Dec": when the oldest of these arrived. */
export function sinceNote(times: string[], now: Date): string | undefined {
  if (!times.length) return undefined;
  const oldest = new Date(times.reduce((a, b) => (a < b ? a : b)));
  const day = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: TZ });
  return day(oldest) === day(now)
    ? `Since ${oldest.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ })}`
    : `Since ${oldest.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ })}`;
}
