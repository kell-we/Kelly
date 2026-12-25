/**
 * Working-hours clock for the admin view ("Late by 3h" = 3 working hours).
 * Same working hours as the fake api's reply-time clock (src/shared/api: Mon–Fri 9:00–17:00, UTC+7, TO CONFIRM).
 * Keep the two in step until the real backend gives us due times.
 */
const WORK = { startHour: 9, endHour: 17, utcOffsetHours: 7 };

/** Working hours between two moments (0 if `to` is not after `from`). */
export function businessHoursBetween(from: Date, to: Date): number {
  if (to <= from) return 0;
  const shift = WORK.utcOffsetHours * 3600_000;
  const a = new Date(from.getTime() + shift); // "local" time via UTC fields
  const b = new Date(to.getTime() + shift);
  let total = 0;
  const day = new Date(a);
  day.setUTCHours(0, 0, 0, 0);
  while (day < b) {
    const weekday = day.getUTCDay();
    if (weekday !== 0 && weekday !== 6) {
      const start = new Date(day); start.setUTCHours(WORK.startHour, 0, 0, 0);
      const end = new Date(day); end.setUTCHours(WORK.endHour, 0, 0, 0);
      const overlap = Math.min(end.getTime(), b.getTime()) - Math.max(start.getTime(), a.getTime());
      if (overlap > 0) total += overlap;
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return total / 3600_000;
}

/** Midnight that starts the working-clock day (UTC+7) `days` after the one `now` falls in. */
function dayStart(now: Date, days: number): Date {
  const shift = WORK.utcOffsetHours * 3600_000;
  const d = new Date(now.getTime() + shift);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return new Date(d.getTime() - shift);
}

/** End of today on the working clock (UTC+7): midnight tonight. */
export const endOfToday = (now: Date = new Date()) => dayStart(now, 1);

/** Start of this week on the working clock (UTC+7): Monday 00:00. */
export function startOfWeek(now: Date = new Date()): Date {
  const shift = WORK.utcOffsetHours * 3600_000;
  const weekday = new Date(now.getTime() + shift).getUTCDay(); // 0 = Sunday
  return dayStart(now, -((weekday + 6) % 7));
}

/** "Wednesday 9 December" on the working clock (UTC+7), for page subtitles. */
export const todayLabel = (now: Date = new Date()) =>
  now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Ho_Chi_Minh" });

/** The admin's one clock: Vietnam time (UTC+7, the working clock), 12-hour, e.g. "3:54 PM". Used everywhere. */
export const ADMIN_TZ = "Asia/Ho_Chi_Minh";

/** "3:54 PM" (UTC+7). */
export const clockText = (d: Date | string) =>
  new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: ADMIN_TZ });

/** "15 Dec" (UTC+7). */
export const dayText = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: ADMIN_TZ });

/** Same calendar day on the admin clock (UTC+7)? */
export const sameDay = (a: Date | string, b: Date | string) =>
  new Date(a).toLocaleDateString("en-GB", { timeZone: ADMIN_TZ }) === new Date(b).toLocaleDateString("en-GB", { timeZone: ADMIN_TZ });

/** "15 Dec, 3:54 PM": the short due / decide-by date everywhere in the admin. */
export const dueDateText = (d: Date | string) => `${dayText(d)}, ${clockText(d)}`;

/** Full date for hover: "Thursday 10 December 2026, 5:00 PM". */
export const fullDateText = (d: Date | string) =>
  `${new Date(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: ADMIN_TZ })}, ${clockText(d)}`;

/** A working day: 8 working hours (9:00–17:00). */
export const WORKING_DAY_HOURS = WORK.endHour - WORK.startHour;

/**
 * The one "Late by" in the admin (requests and appeals), on the working clock: "Late by 20m", "Late by 5h"
 * (working hours), then "Late by 1 working day", "Late by 9 working days" (8 working hours = 1 working day,
 * whole days only). Same clock as "Very late" (over 1 working day late) and the reply / decide-by deadlines.
 */
/** Short, one-line form for table cells: "Late · 20m", "Late · 5h", "Late · 13 days" (working time, like lateByText). */
export function lateShortText(due: Date, now: Date = new Date()): string {
  return lateByText(due, now).replace(/^Late by /, "Late · ").replace(/ working (days?)$/, " $1");
}

export function lateByText(due: Date, now: Date = new Date()): string {
  const hours = businessHoursBetween(due, now);
  const minutes = Math.max(1, Math.round(hours * 60));
  if (minutes < 60) return `Late by ${minutes}m`;
  if (hours < WORKING_DAY_HOURS) return `Late by ${Math.max(1, Math.floor(hours))}h`;
  const days = Math.floor(hours / WORKING_DAY_HOURS);
  return `Late by ${days} working ${days === 1 ? "day" : "days"}`;
}
