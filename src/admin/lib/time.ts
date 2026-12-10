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

/** "15 Dec, 12:41": day month, 24-hour clock. The short due / decide-by date everywhere in the admin. */
export const dueDateText = (d: Date | string) =>
  new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Full date for hover: "Thursday 10 December 2026, 17:00". */
export const fullDateText = (d: Date | string) =>
  new Date(d).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Appeals: "Late by 1 day", "Late by 3 days", "Late by 5h", "Late by 20m" (real time since the decide-by date). */
export function lateByText(due: Date, now: Date = new Date()): string {
  const minutes = Math.max(1, Math.floor((now.getTime() - due.getTime()) / 60_000));
  if (minutes < 60) return `Late by ${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Late by ${hours}h`;
  const days = Math.floor(hours / 24);
  return `Late by ${days} ${days === 1 ? "day" : "days"}`;
}
