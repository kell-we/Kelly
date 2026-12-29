/**
 * Overview dashboard numbers. Every number comes from the same rows and rules as the lists it links to
 * (lib/requests + lib/stats), so the Overview always agrees with them.
 *
 * Privacy: only what the person's lists show (the api and lib/requests isShown): a partner's own company, or Ecomdy's.
 * Chart = this week, Monday to Sunday, on the working clock (UTC+7): the real requests in the list, plus
 * lib/requestInfo chartExtras (new requests that aren't in the sample list). Days after today stay empty.
 * Solved counts only the list, so the week's Solved total is the "Solved this week" card.
 */
import { api } from "./adminApi";
import type { ID } from "@shared/types";
import type { Viewer } from "./me";
import { isEscalated, isShown, requestPath, toRow, type InboxRow } from "./requests";
import { chartExtras } from "./requestInfo";
import { inStat, lastWeekNote, solvedTimes, type StatId } from "./stats";
import { appealsFor, assignOwners, withLocal } from "./store";
import { endOfToday, startOfWeek } from "./time";
import { urgencyRank } from "./urgencyRules";

/** One row of "Needs attention". */
export interface AttentionRow { row: InboxRow; partnerName: string | null; href: string }

/** At most this many rows in "Needs attention" ("See all" opens the full list in the same order). */
const ATTENTION_MAX = 8;

export interface OverviewData {
  /**
   * The stat cards under the banner (the Urgent card uses `urgentCount`). Urgency comes from the rules (message context), never from time,
   * so there's no "late" or "due" card. Inbox + Appeals together (Solved included).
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
   * What each card counts, when that includes appeals: "3 requests · 1 appeal". null = no appeals in it. The Inbox has cards
   * with the same names that never count appeals, so this says why the numbers can differ.
   */
  madeOf: Record<"urgent" | "waiting" | "mine" | "solved", string | null>;
  /**
   * Open requests by urgency first (Urgent → Normal → Low), then most late first inside each group (byAttention).
   * At most 8. Inbox + Appeals.
   */
  attention: AttentionRow[];
  /**
   * ALL open urgent requests this team can act on (not just the 8 shown; a partner's never include the ones with Ecomdy). The ONE urgent number:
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
  await assignOwners();
  const [all, team, products, partners] = await Promise.all([
    api.listConversations(viewer),
    api.listTeam(viewer),
    api.listProducts(),
    api.listPartners(),
  ]);
  const conversations = all.map(withLocal);
  const appeals = await appealsFor(conversations);
  const data = { team, products, appeals };
  const now = new Date();
  const solved = solvedTimes(conversations, appeals);
  const count = (rows: InboxRow[], stat: StatId) => rows.filter((r) => inStat(r, stat, solved.get(r.id) ?? null, now)).length;
  // Solved time per row, only for rows that count as solved (same rule as the tile).
  const solvedOn = (rows: InboxRow[]) => rows.flatMap((r) => (inStat(r, "solved", solved.get(r.id) ?? null, now) ? [solved.get(r.id)!.toISOString()] : []));
  // Needs attention: urgency first (so the "N urgent" header matches the top rows), then most late first, then
  // soonest due, then oldest first. Unlike the Inbox's sort, very late Normal rows don't jump above Urgent ones.
  const openByUrgency = (rows: InboxRow[]) => rows.filter((r) => !r.done && !r.readOnly).sort(byAttention).slice(0, ATTENTION_MAX);
  const mineUrgent = (rows: InboxRow[]) => rows.filter((r) => inStat(r, "mine", null, now) && r.urgency === "urgent").length;
  const madeOf = (rows: InboxRow[], stat: StatId): string | null => {
    const counted = rows.filter((r) => inStat(r, stat, solved.get(r.id) ?? null, now));
    const appealCount = counted.filter((r) => r.isAppeal).length;
    const requestCount = counted.length - appealCount;
    if (!appealCount) return null;
    return [requestCount && `${requestCount} ${requestCount === 1 ? "request" : "requests"}`, `${appealCount} ${appealCount === 1 ? "appeal" : "appeals"}`].filter(Boolean).join(" · ");
  };
  const extras = chartExtras[viewer.side === "ecomdy" ? "ecomdy" : viewer.partnerId] ?? { new: [] };
  const weekRange = weekRangeText(now);
  const openWith = (rows: InboxRow[], u: InboxRow["urgency"]) => rows.filter((r) => !r.done && !r.readOnly && r.urgency === u).length;

  // The same requests for every number (cards, Needs attention, chart): Inbox + Appeals, the "All requests" list.
  // A partner's open ones that are with Ecomdy don't count as work: they're in the list and the chart only.
  const convs = conversations.filter(isShown);
  const rows = convs.map((c) => toRow(c, data));

  // New = the day each request reached this side: created, or (Ecomdy) escalated to it.
  const ecomdy = viewer.side === "ecomdy";
  const partnerName = (id: ID | null) => (id === null ? "Ecomdy customer" : partners.find((p) => p.id === id)?.name ?? "Partner");
  return {
    cards: {
      waiting: count(rows, "waiting"),
      mine: count(rows, "mine"),
      mineUrgent: mineUrgent(rows),
      solved: count(rows, "solved"),
      lastWeek: lastWeekNote(rows, solved, now),
    },
    madeOf: { urgent: madeOf(rows, "urgent"), waiting: madeOf(rows, "waiting"), mine: madeOf(rows, "mine"), solved: madeOf(rows, "solved") },
    attention: openByUrgency(rows).map((row) => ({ row, ...about(row.id) })),
    urgentCount: openWith(rows, "urgent"),
    urgentMine: mineUrgent(rows),
    normalCount: openWith(rows, "normal"),
    // Solved = the same solved times as "Solved this week".
    days: thisWeek(convs.map((c) => (ecomdy && isEscalated(c) ? c.escalation!.at : c.createdAt)), solvedOn(rows), extras, now),
    weekRange,
  };

  function about(id: ID): Omit<AttentionRow, "row"> {
    const c = convs.find((x) => x.id === id)!;
    return { partnerName: ecomdy ? partnerName(c.partnerId) : null, href: requestPath(c) };
  }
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
