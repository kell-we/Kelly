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
