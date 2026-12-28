/**
 * "Remind me" (Request page → Properties, only while a request is Waiting for customer).
 * A personal nudge: at the chosen time the signed-in person gets a notification in the bell.
 * It never touches Reply due, Decide by or the status. If the customer has answered by then, there's no nudge.
 * In memory only, like the fake api: reloading the page resets it.
 */
import type { ID } from "@shared/types";
import { changed } from "./store";
import { ADMIN_TZ } from "./time";

const reminders = new Map<string, Date>();
const key = (agentId: ID, requestId: ID) => `${agentId}:${requestId}`;

export const reminderOf = (agentId: ID, requestId: ID): Date | null => reminders.get(key(agentId, requestId)) ?? null;

/** Sets it (null = remove it). Returns a function that puts the old one back (Undo). */
export function setReminder(agentId: ID, requestId: ID, at: Date | null): () => void {
  const k = key(agentId, requestId);
  const before = reminders.get(k) ?? null;
  const put = (d: Date | null) => { if (d) reminders.set(k, d); else reminders.delete(k); changed(); };
  put(at);
  // The bell re-reads when it's time (setTimeout can't wait longer than about 24 days).
  const wait = at ? at.getTime() - Date.now() : 0;
  if (at && wait > 0 && wait < 2 ** 31 - 1) window.setTimeout(changed, wait + 500);
  return () => put(before);
}

/** This person's reminders that are due: request id → when. */
export const dueReminders = (agentId: ID, now: Date): Map<ID, Date> =>
  new Map([...reminders].filter(([k, at]) => k.startsWith(`${agentId}:`) && at <= now).map(([k, at]) => [k.slice(agentId.length + 1), at]));

// ---------- Dates (the admin clock, UTC+7; reminders come at 9:00 AM, when the working day starts) ----------

/** "2026-12-29" on the admin clock, `days` after `now`. */
export function dayKey(now: Date, days = 0): string {
  return new Date(now.getTime() + days * 86_400_000).toLocaleDateString("en-CA", { timeZone: ADMIN_TZ });
}
/** 9:00 AM (UTC+7) on that day. */
export const morningOf = (day: string) => new Date(`${day}T09:00:00+07:00`);

/** Days until next week's Monday (at least 2, so "Next week" is never the same day as "Tomorrow"). */
function daysToNextWeek(now: Date): number {
  const weekday = new Date(`${dayKey(now)}T00:00:00Z`).getUTCDay();
  const days = (8 - weekday) % 7 || 7;
  return days < 2 ? days + 7 : days;
}

export const quickPicks = (now: Date): { id: string; label: string; at: Date }[] => [
  { id: "tomorrow", label: "Tomorrow", at: morningOf(dayKey(now, 1)) },
  { id: "3days", label: "In 3 days", at: morningOf(dayKey(now, 3)) },
  { id: "week", label: "Next week", at: morningOf(dayKey(now, daysToNextWeek(now))) },
];

/** "Tue 29 Dec, 9:00 AM". */
export const reminderText = (d: Date) =>
  `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: ADMIN_TZ }).replace(",", "")}, ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: ADMIN_TZ })}`;
