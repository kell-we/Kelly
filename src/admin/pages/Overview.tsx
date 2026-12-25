import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@shared/components";
import { BannerGlow, BannerSweep, popClass, useBannerWelcome, useCountUp, type BannerWelcome } from "../components/BannerWelcome";
import { RecentActivity } from "../components/RecentActivity";
import { StatCards, StatCardsLoading } from "../components/StatCards";
import { OwnerName } from "../components/OwnerName";
import { StatusPill } from "../components/StatusPill";
import { UrgencyPill } from "../components/UrgencyPill";
import { basePath, inboxPath, me } from "../lib/me";
import { clearPrefetchedOverview, loadOverview, peekPrefetchedOverview, type OverviewData } from "../lib/overview";
import { useEntrance } from "../lib/motion";
import { useSession } from "../lib/session";
import { getPersonStats, ratingChange } from "../lib/requestInfo";
import { statLabel } from "../lib/stats";
import { useRequestsVersion } from "../lib/store";
import { todayLabel } from "../lib/time";
import { DueCell } from "../components/DueCell";
import s from "./Overview.module.css";

/**
 * Overview (both sides): a dashboard above the lists. Every number links to the list it came from,
 * and uses the same rules, so they always match. Login still lands on the Inbox.
 * Colours: only the main colour (and tints mixed from it), white, greys, red for urgent numbers, green for solved.
 * No "late" or "due" anywhere: urgency comes from the urgency rules (message context), not from time.
 *
 * Staff only: the rating card is the signed-in person's own. No chatbot numbers here (they live on Chatbot knowledge),
 * no team card.
 *
 * Layout: banner on top; 4 stat cards (Urgent, Waiting for customer, Assigned to you, Solved this week); then 2 columns (~62 / 38, gap 24) that end on the same line.
 * Left: Needs attention (up to 8 rows). Right: Recent activity.
 * Order: banner → stat cards → one full-width chart card ("This week", Monday → Sunday) → the columns, 24px apart.
 * One urgent number (OverviewData.urgentCount) for the Urgent card, the banner line and "Needs attention".
 * Below 1100px: one column. Recent activity loads on its own (lib/activity), so it stays mounted while the rest loads.
 */

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: OverviewData };

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/** "Good morning" before 12:00, "Good afternoon" before 18:00, else "Good evening" (working clock, UTC+7). */
function greeting(now = new Date()): string {
  const hour = Number(now.toLocaleTimeString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh" }).slice(0, 2));
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

/** "3 urgent requests need a reply. 1 is yours." (from the same urgent count as the Urgent card). */
function urgentLine(total: number, mine: number): string {
  if (total === 0) return "No urgent requests need a reply.";
  const first = total === 1 ? "1 urgent request needs a reply." : `${total} urgent requests need a reply.`;
  const second = mine === 0 ? "None are yours." : total === 1 ? "It's yours." : `${mine} ${mine === 1 ? "is" : "are"} yours.`;
  return `${first} ${second}`;
}

export function Overview() {
  const session = useSession();
  // Straight after sign-in the data was loaded during the welcome: start filled, no grey placeholders.
  const [state, setState] = useState<State>(() => {
    const data = peekPrefetchedOverview(me);
    return data ? { kind: "ready", data } : { kind: "loading" };
  });
  useEffect(() => { clearPrefetchedOverview(); }, []);
  // Entrance on first load (lib/motion), also straight after the welcome: banner, the 4 cards, the chart, then the 2 columns.
  const entrance = useEntrance(state.kind !== "loading", { cards: 4, tabs: true });
  // Straight after sign-in only: a ~3s welcome moment on the banner and rating card (components/BannerWelcome).
  const welcome = useBannerWelcome();
  const isEcomdy = me.side === "ecomdy";
  const base = basePath();
  const inbox = inboxPath();
  // Each card opens the list it counts. Partner: the Inbox (Mine / Waiting tabs, or All + a filter).
  // Ecomdy: Escalated (every Ecomdy number here comes from its rows; Solved this week opens its Solved tab).
  const statLink = (stat: "urgent" | "waiting" | "mine" | "solved") =>
    isEcomdy ? (stat === "solved" ? `${base}/escalated?tab=solved&stat=solved` : `${base}/escalated?stat=${stat}`)
    : stat === "mine" ? `${inbox}?tab=mine` : stat === "waiting" ? `${inbox}?tab=waiting` : `${inbox}?tab=all&stat=${stat}`;
  // Banner button: your urgent requests. Partner: Mine tab + the Urgent filter. Ecomdy: Escalated has no
  // "urgent + mine" filter, so it opens "Assigned to you" (urgent rows come first there).
  const myUrgentLink = isEcomdy ? `${base}/escalated?stat=mine` : `${inbox}?tab=mine&stat=urgent`;

  const load = useCallback(async (): Promise<State> => {
    try { return { kind: "ready", data: await loadOverview(me) }; }
    catch (e) { return { kind: "error", message: errorText(e) }; }
  }, []);
  const reload = useCallback(() => { setState({ kind: "loading" }); load().then(setState); }, [load]);

  // Re-read quietly whenever a request changes, like the lists.
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    load().then((next) => { if (live) setState((prev) => (next.kind === "error" && prev.kind === "ready" ? prev : next)); });
    return () => { live = false; };
  }, [load, version]);

  const data = state.kind === "ready" ? state.data : null;

  return (
    <main className={s.page} {...entrance.attrs}>
      <h1 className="sr-only">Overview</h1>

      <section className={`${s.banner} enter-title`} aria-label="Today">
        <BannerPattern />
        <div className={s.bannerText}>
          <p className={s.date}>{todayLabel()}</p>
          <p className={s.welcome}>{greeting()}, {session?.firstName ?? ""}</p>
          {/* Same urgent count as the Urgent card and "Needs attention". A grey bar while it loads. */}
          {data ? <p className={s.sub}>{urgentLine(data.urgentCount, data.urgentMine)}</p>
            : <span className={s.subLoading} aria-hidden="true" />}
          {/* Only when some urgent requests are yours (otherwise the list it opens would be empty). */}
          {data && data.urgentMine > 0 && (
            <Link to={myUrgentLink} className={s.urgentLink}>View my urgent requests <span aria-hidden="true">→</span></Link>
          )}
        </div>
        <YourRating welcome={welcome} />
        <BannerSweep welcome={welcome} />
      </section>

      {state.kind === "error" && (
        <div className={s.error} role="alert">
          <p>⚠ Couldn't load the overview. {state.message}</p>
          <Button variant="secondary" onClick={reload}>Retry</Button>
        </div>
      )}

      {/* 4 stat cards (the lists' tile style), each opening the list it counts. */}
      {state.kind === "loading" && <StatCardsLoading labels={[statLabel.urgent, statLabel.waiting, statLabel.mine, statLabel.solved]} />}
      {data && (
        <StatCards
          className="enter-cards"
          cards={[
            { id: "urgent", label: statLabel.urgent, value: data.urgentCount, note: "Reply to these first", to: statLink("urgent") },
            { id: "waiting", label: statLabel.waiting, value: data.cards.waiting, note: "Paused until they reply", to: statLink("waiting") },
            { id: "mine", label: statLabel.mine, value: data.cards.mine, note: `${data.cards.mineUrgent} urgent`, to: statLink("mine") },
            { id: "solved", label: statLabel.solved, value: data.cards.solved, note: data.cards.lastWeek, to: statLink("solved") },
          ]}
        />
      )}

      {/* Full-width chart under the stat cards, then the 2 columns. */}
      {/* The chart comes in where tabs would (after the last card). */}
      {data && <div className="enter-tabs" style={{ minWidth: 0 }}><Chart title="This week" range={data.weekRange} days={data.days} /></div>}
      {state.kind === "loading" && <div className={`${s.chartCard} ${s.greyChart}`} aria-hidden="true" />}

      {state.kind !== "error" && (
        <div className={`${s.layout} enter-rows`}>
          <div className={s.left}>
            {data ? <NeedsAttention data={data} isEcomdy={isEcomdy} base={base} /> : <LoadingAttention />}
          </div>

          <div className={s.right}>
            <RecentActivity className={s.activity} />
          </div>
        </div>
      )}
    </main>
  );
}

// ---------- Your rating (banner, right side): a flip card, this month on the front, last month on the back ----------
/**
 * The signed-in person's own numbers only (lib/requestInfo): the average of the ratings customers gave them, and the
 * requests they solved ("helped"). No company name, no chatbot numbers.
 * Straight at rest (no tilt), 12px corners, a soft shadow, 4/8/12/16/24 spacing.
 * Hover (mouse): flips to the back after 150ms; mouse out: back to the front. Both faces hide their backface, and
 * the back face is pre-turned 180deg, so it never shows mirrored.
 * Touch and keyboard: tap / click / Enter / Space flips it. Reduced motion: no flip, the faces just swap (CSS).
 * Straight after sign-in: the gold glow, star pop and count-up of components/BannerWelcome (once, ~3s).
 * Hidden for someone with no numbers yet.
 */
function YourRating({ welcome }: { welcome: BannerWelcome }) {
  const [flipped, setFlipped] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const descId = useId();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const mine = getPersonStats(me.side === "ecomdy" ? "ecomdy" : me.partnerId, me.agentId);
  const shownRating = useCountUp(mine?.avgRating ?? 0, welcome);
  if (!mine || mine.avgRating === null) return null;
  const change = ratingChange(mine);
  const changeText = change === null ? null : change === 0 ? "±0.0" : `${change > 0 ? "+" : "−"}${Math.abs(change).toFixed(1)}`;
  const changeClass = change === null || change === 0 ? s.changeSame : change > 0 ? s.changeUp : s.changeDown;
  const helped = (n: number) => `${n} ${n === 1 ? "customer" : "customers"}`;
  const description = [
    `Your rating this month: ${mine.avgRating.toFixed(1)} out of 5`,
    change === null ? "" : change === 0 ? ", same as last month" : `, ${change > 0 ? "up" : "down"} ${Math.abs(change).toFixed(1)} from last month`,
    `. You helped ${helped(mine.helped)}.`,
    mine.lastMonthRating !== null ? ` Last month: ${mine.lastMonthRating.toFixed(1)}, helped ${helped(mine.lastMonthHelped)}.` : "",
  ].join("");

  // Mouse only: touch fires its own fake hover, so a tap is handled by the click alone.
  const enter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFlipped(true), 150);
  };
  const leave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(timer.current);
    setFlipped(false);
  };
  const toggle = () => { window.clearTimeout(timer.current); setFlipped((v) => !v); };

  return (
    <div className={`${s.rateCard} ${flipped ? s.flipped : ""}`} onPointerEnter={enter} onPointerLeave={leave}>
      <div className={s.tilt}>
        <BannerGlow welcome={welcome} />
        <div role="button" tabIndex={0} className={s.flipper} aria-pressed={flipped} aria-label="Show last month's rating" aria-describedby={descId}
          onClick={toggle}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}>
          <div className={`${s.face} ${s.faceFront}`} aria-hidden="true">
            <span className={s.frontTop}>
              <span className={`${s.starDot} ${popClass(welcome)}`}>{starIcon}</span>
              <span className={s.frontText}>
                <span className={s.ratingLine}>
                  <b className={s.bigRating}>{shownRating.toFixed(1)}</b> <span className={s.outOf}>/ 5</span>
                  {changeText && <span className={`${s.change} ${changeClass}`}>{changeText}</span>}
                </span>
                <span className={s.rateLabel}>Your rating · this month</span>
              </span>
            </span>
            <span className={s.helped}>You helped {helped(mine.helped)}</span>
          </div>
          <div className={`${s.face} ${s.faceBack}`} aria-hidden="true">
            <span className={s.backTitle}>Last month</span>
            <span className={s.backValue}>
              {mine.lastMonthRating === null ? "No ratings" : mine.lastMonthRating.toFixed(1)} · helped {helped(mine.lastMonthHelped)}
            </span>
          </div>
        </div>
      </div>
      <span id={descId} className="sr-only">{description}</span>
    </div>
  );
}

// ---------- Banner pattern (right side, behind the rating card) ----------
/**
 * Flat pieces of our UI (chat bubbles, a typing bubble, a pill, dots) in white at 6–12% opacity. Decoration only.
 * Drawn in a 560 × 180 box pinned to the banner's right edge; every shape sits fully inside it (nothing cut off).
 * The rating card covers about x 228–528, so most shapes sit to its left and peek out around it. No blur, no tilt.
 */
function BannerPattern() {
  return (
    <svg className={s.pattern} viewBox="0 0 560 180" fill="#ffffff" aria-hidden="true" focusable="false">
      <rect x="40" y="24" width="112" height="36" rx="12" opacity="0.1" />
      <rect x="96" y="72" width="96" height="32" rx="12" opacity="0.07" />
      <rect x="24" y="128" width="64" height="20" rx="10" opacity="0.08" />
      <rect x="120" y="124" width="56" height="28" rx="14" opacity="0.06" />
      <circle cx="136" cy="138" r="3" opacity="0.06" />
      <circle cx="148" cy="138" r="3" opacity="0.06" />
      <circle cx="160" cy="138" r="3" opacity="0.06" />
      <circle cx="12" cy="84" r="3" opacity="0.1" />
      <circle cx="188" cy="24" r="4" opacity="0.08" />
      <circle cx="212" cy="160" r="3" opacity="0.1" />
      <circle cx="544" cy="24" r="3" opacity="0.08" />
      <circle cx="544" cy="160" r="4" opacity="0.1" />
    </svg>
  );
}

// ---------- Needs attention ----------
/**
 * Urgency first (the Inbox's dot + word), then most late first in each level (lib/overview byAttention). No time column: urgency comes from rules,
 * not time. Header: "Needs attention · 3 urgent · 4 normal" (real counts of every open request "See all" opens).
 * The product sits under the title ("#c-7 · Ads account"), so the row fits the card next to the urgency column.
 * Status column: partners only. Ecomdy's card lists only escalated requests, so every row would say "Escalated":
 * the column is dropped there. A partner's card mixes Open, In progress, Waiting, Escalated and Blocked, so it stays.
 */
function NeedsAttention({ data, isEcomdy, base }: { data: OverviewData; isEcomdy: boolean; base: string }) {
  const showStatus = !isEcomdy;
  const now = new Date();

  return (
    <section className={s.attention} aria-labelledby="ov-attention">
      <div className={s.cardHead}>
        <h2 id="ov-attention" className={s.cardTitle}>
          Needs attention
          <span className={s.headCount}>
            {" · "}<span className={data.urgentCount > 0 ? s.urgentCount : undefined}>{data.urgentCount} urgent</span>{" · "}{data.normalCount} normal
          </span>
        </h2>
        {/* The full list. */}
        <Link to={isEcomdy ? `${base}/escalated` : `${inboxPath()}?tab=all`} className={s.seeAll}>See all</Link>
      </div>
      {data.attention.length === 0 ? (
        <p className={s.empty}>{isEcomdy ? "No open escalations right now." : "No open requests right now."}</p>
      ) : (
        <table className={`${s.attentionTable} ${isEcomdy ? s.withPartner : ""}`}>
          <caption className="sr-only">Open requests by urgency (Urgent, Normal, Low), most late first in each group.</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Urgency</th>
              <th scope="col">Request · product</th>
              {isEcomdy && <th scope="col">Partner</th>}
              {showStatus && <th scope="col">Status</th>}
              <th scope="col">Owner</th>
              <th scope="col">Reply due (working time)</th>
            </tr>
          </thead>
          <tbody>
            {data.attention.map(({ row, partnerName }) => (
                <tr key={row.id}>
                  <td><UrgencyPill urgency={row.urgency} dot /></td>
                  <td className={s.attRequest}>
                    {/* Title (cut with "…") over "#id · product" (the Inbox's request cell pattern). */}
                    <span className={s.attTitleCell}>
                      <Link to={`${base}/${isEcomdy ? "escalated" : "requests"}/${row.id}`} className={s.attTitle} title={row.title}>{row.title}</Link>
                      <span className={s.attId} title={`#${row.id} · ${row.productName}`}>#{row.id} · {row.productName}</span>
                    </span>
                  </td>
                  {isEcomdy && <td className={s.attMuted}>{partnerName}</td>}
                  {showStatus && <td><StatusPill status={row.status} /></td>}
                  {/* Every request has an owner from the start (auto-assign); a tag only when it was reassigned. */}
                  <td><OwnerName row={row} /></td>
                  {/* Same text and colours as the Inbox's Reply due: red bold "Late by …", grey "Due in …" / "Paused". */}
                  <DueCell row={row} now={now} className={s.attDue} />
                </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

// ---------- Chart (full width): grouped bars, New + Solved per day ----------
/** SVG height: 14 for the numbers above the bars + 126 of bars + 16 for the day labels. Keeps the card under 260px. */
const CHART_H = 172;
const PAD_LEFT = 32, PAD_RIGHT = 8, TOP = 14, BOTTOM = 32; // BOTTOM: two label lines (day, DD/MM)
const BAR_MAX = 28, PAIR_GAP = 6, RADIUS = 6;

/** A bar with only its top corners rounded (radius never more than half its width or its height). */
function barPath(x: number, w: number, yTop: number, yBase: number): string {
  const h = yBase - yTop;
  if (h <= 0) return "";
  const r = Math.min(RADIUS, w / 2, h);
  return `M${x},${yBase} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + w - r} Q${x + w},${yTop} ${x + w},${yTop + r} V${yBase} Z`;
}

/** The chart box's width in pixels, so the SVG fills the card without stretching its text. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setW(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/**
 * The last 7 days, oldest first (today last, in bold): New (main colour) and Solved (green) side by side.
 * Hover or focus a day (each day is a focusable strip over the chart): its column lights up and a tooltip shows
 * "Wed · 5 new · 2 solved". Bars grow once on load (400ms, 40ms apart per day); reduced motion: instant (theme.css).
 * Screen readers: the SVG's aria-label summary, the hidden table, and each day strip's own label.
 */
function Chart({ title, range, days }: { title: string; range: string; days: OverviewData["days"] }) {
  const [boxRef, W] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const H = CHART_H;
  const base = H - BOTTOM;
  const max = Math.max(4, ...days.map((d) => Math.max(d.new, d.solved)));
  const half = Math.ceil(max / 2);
  const top = half * 2; // 3 axis labels: 0, half, top
  const y = (n: number) => TOP + (base - TOP) * (1 - n / top);
  const n = days.length; // always 7: Monday → Sunday
  const slot = W > 0 ? (W - PAD_LEFT - PAD_RIGHT) / n : 0;
  const barW = Math.max(4, Math.min(BAR_MAX, (slot - PAIR_GAP - 16) / 2));
  const slotX = (i: number) => PAD_LEFT + i * slot;
  const pairX = (i: number) => slotX(i) + (slot - (barW * 2 + PAIR_GAP)) / 2;
  // Monday → today only (days after today have no counts).
  const shown = days.flatMap((d, i) => (d.future ? [] : [i]));
  const total = days.reduce((a, d) => a + d.new, 0);
  const solvedTotal = days.reduce((a, d) => a + d.solved, 0);
  const dayName = (i: number) => (days[i].today ? `Today (${days[i].label} ${days[i].date})` : `${days[i].label} ${days[i].date}`);
  const dayText = (i: number) => `${dayName(i)} · ${days[i].new} new · ${days[i].solved} solved`;
  const summary = `${title}, ${range}: ${total} new, ${solvedTotal} solved. By day: ${shown.map((i) => `${dayName(i)} ${days[i].new} new, ${days[i].solved} solved`).join("; ")}.`;

  return (
    <section className={s.chartCard} aria-labelledby="ov-chart">
      <div className={s.cardHead}>
        <h2 id="ov-chart" className={s.cardTitle}>{title} <span className={s.chartRange}>{range}</span></h2>
        <span className={s.legend} aria-hidden="true">
          <span className={s.legendItem}><span className={`${s.swatch} ${s.swatchNew}`} />New</span>
          <span className={s.legendItem}><span className={`${s.swatch} ${s.swatchSolved}`} />Solved</span>
        </span>
      </div>
      <p className={s.chartSummary}><b>{total}</b> new · <b>{solvedTotal}</b> solved</p>
      <div ref={boxRef} className={s.chartBox} onMouseLeave={() => setActive(null)}>
        {W > 0 && (
          <>
            <svg className={s.chart} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} focusable="false">
              {active !== null && <rect className={s.dayHighlight} x={slotX(active)} y={0} width={slot} height={base} rx={8} />}
              {[0, half, top].map((v) => (
                <g key={v}>
                  <line className={s.grid} x1={PAD_LEFT} x2={W - PAD_RIGHT} y1={y(v)} y2={y(v)} strokeWidth="1" />
                  <text className={s.axis} x={PAD_LEFT - 10} y={y(v) + 4} textAnchor="end" fontSize="12">{v}</text>
                </g>
              ))}
              {days.map((d, i) => {
                const cx = slotX(i) + slot / 2;
                const bars = [
                  { n: d.new, x: pairX(i), cls: s.barNew, text: s.valueNew },
                  { n: d.solved, x: pairX(i) + barW + PAIR_GAP, cls: s.barSolved, text: s.valueSolved },
                ];
                // Days after today: no bars, no numbers; the label stays (light grey) so the week always has 7 slots.
                const labelCls = d.today ? s.dayToday : d.future ? s.dayFuture : s.axis;
                return (
                  <g key={i} style={{ "--i": i } as CSSProperties}>
                    {!d.future && bars.map((b, k) => (
                      <g key={k}>
                        <path className={`${b.cls} ${s.grow}`} d={barPath(b.x, barW, y(b.n), base)} />
                        {/* The number above the bar, hidden at 0. */}
                        {b.n > 0 && <text className={`${b.text} ${s.valueIn}`} x={b.x + barW / 2} y={y(b.n) - 4} textAnchor="middle" fontSize="12" fontWeight="600">{b.n}</text>}
                      </g>
                    ))}
                    <text className={labelCls} x={cx} y={H - 18} textAnchor="middle" fontSize="12" fontWeight={d.today ? 700 : 400}>
                      <tspan x={cx}>{d.today ? "Today" : d.label}</tspan>
                      <tspan x={cx} dy="14">{d.date}</tspan>
                    </text>
                  </g>
                );
              })}
            </svg>
            {/* One focusable strip per day over the chart: hover or Tab to it for the tooltip. */}
            <ul className={s.dayStrips} aria-label={`${title}, ${range}`}>
              {shown.map((i) => (
                <li key={i} tabIndex={0} className={s.dayHit} style={{ left: slotX(i), width: slot }} aria-label={dayText(i).replaceAll(" · ", ", ")}
                  onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive((a) => (a === i ? null : a))} />
              ))}
            </ul>
            {active !== null && (
              <span className={s.tooltip} aria-hidden="true"
                style={{ left: Math.min(Math.max(slotX(active) + slot / 2, 80), W - 80), top: Math.max(0, y(Math.max(days[active].new, days[active].solved)) - 44) }}>
                {dayText(active)}
              </span>
            )}
          </>
        )}
      </div>
      <table className="sr-only">
        <caption>{title} ({range}): requests per day, Monday to today</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">New</th><th scope="col">Solved</th></tr></thead>
        <tbody>
          {shown.map((i) => (
            <tr key={i}><th scope="row">{dayName(i)}</th><td>{days[i].new}</td><td>{days[i].solved}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// ---------- Loading: grey placeholders the same size as each card ----------
function LoadingAttention() {
  return (
    <>
      <span className="sr-only" role="status">Loading the overview…</span>
      <div className={s.attention} aria-hidden="true">
        <div className={s.cardHead}><span className={s.greyBar} /></div>
        {Array.from({ length: 5 }, (_, i) => <span key={i} className={s.greyRow} />)}
      </div>
    </>
  );
}

// ---------- Star icon (rating card) ----------
const icon = (d: ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const starIcon = icon(<path fill="currentColor" d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6-4.5-4.2 6.1-.8z" />);
