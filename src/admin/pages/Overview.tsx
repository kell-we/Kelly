import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@shared/components";
import type { ID } from "@shared/types";
import { RecentActivity } from "../components/RecentActivity";
import { StatusPill } from "../components/StatusPill";
import { basePath, me } from "../lib/me";
import { loadOverview, WEEK_DAYS, type OverviewData } from "../lib/overview";
import { useSession } from "../lib/session";
import { replyDueText } from "../lib/requests";
import { getOverviewStats, getPersonStats, ratingChange } from "../lib/requestInfo";
import { requests, useRequestsVersion } from "../lib/store";
import { useFlash, usePresent } from "../lib/motion";
import s from "./Overview.module.css";

/**
 * Overview (both sides): a dashboard above the lists. Every number links to the list it came from,
 * and uses the same rules, so they always match. Login still lands on the Inbox.
 * Colours: only the main colour (and tints mixed from it), white, greys, and red for late numbers.
 *
 * Layout: banner on top; then 2 columns (~62 / 38, gap 24) that end on the same line.
 * Left: Needs attention (up to 8 rows). Right: Team workload, then Recent activity filling the rest of the column.
 * Order: banner → one full-width chart card ("Requests this week" / Ecomdy: "Escalations this week") → the columns, 24px apart.
 * Below 1100px: one column. Recent activity loads on its own (lib/activity), so it stays mounted while the rest loads.
 */

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: OverviewData };

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/** "Wednesday, 9 December" on the working clock (UTC+7). */
const today = () => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Ho_Chi_Minh" });

export function Overview() {
  const session = useSession();
  const [state, setState] = useState<State>({ kind: "loading" });
  const isEcomdy = me.side === "ecomdy";
  const base = basePath();
  // Partner: the Inbox (All tab, so no row hides behind another tab). Ecomdy: Escalated.
  const statLink = (stat: string) => (isEcomdy ? `${base}/escalated?stat=${stat}` : `${base}?tab=all&stat=${stat}`);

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
    <main className={s.page}>
      <h1 className="sr-only">Overview</h1>

      <section className={s.banner} aria-label="Today">
        <span className={s.circle} aria-hidden="true" />
        <div className={s.bannerText}>
          <p className={s.welcome}>Welcome back, {session?.firstName ?? ""}</p>
          <p className={s.sub}>Here's what's happening with your support today · {today()}</p>
          <div className={s.mini}>
            {data
              ? data.mini.map((m) => (
                  <Link key={m.stat} to={statLink(m.stat)} className={s.miniStat}>
                    <span className={s.miniIcon} aria-hidden="true">{m.stat === "late" ? clockIcon : m.stat === "today" ? calendarIcon : personIcon}</span>
                    <CountUp value={m.value} className={s.miniValue} />
                    <span>{m.label}</span>
                  </Link>
                ))
              : [0, 1].map((i) => <span key={i} className={s.miniPlaceholder} aria-hidden="true" />)}
          </div>
        </div>
        <YourRating />
      </section>

      {state.kind === "error" && (
        <div className={s.error} role="alert">
          <p>⚠ Couldn't load the overview. {state.message}</p>
          <Button variant="secondary" onClick={reload}>Retry</Button>
        </div>
      )}

      {/* Full-width chart right under the banner, then the 2 columns. */}
      {data && <Chart title={isEcomdy ? "Escalations this week" : "Requests this week"} week={data.week} solved={data.solvedWeek} />}
      {state.kind === "loading" && <div className={`${s.chartCard} ${s.greyChart}`} aria-hidden="true" />}

      {state.kind !== "error" && (
        <div className={s.layout}>
          <div className={s.left}>
            {data ? <NeedsAttention data={data} isEcomdy={isEcomdy} base={base} /> : <LoadingAttention />}
          </div>

          <div className={s.right}>
            <ChatbotTile />
            {data ? (
              <section className={s.card} aria-labelledby="ov-team">
                <div className={s.cardHead}>
                  <h2 id="ov-team" className={s.cardTitle}>Team workload</h2>
                </div>
                {data.team.length === 0 ? (
                  <p className={s.empty}>No active teammates yet.</p>
                ) : (
                  <ul className={s.list}>
                    {data.team.map(({ agent, open, late }) => {
                      const name = agent.id === me.agentId ? `${agent.firstName} (you)` : agent.firstName;
                      return (
                        <li key={agent.id} className={s.item}>
                          <span className={s.initials} aria-hidden="true">{agent.firstName.slice(0, 2).toUpperCase()}</span>
                          <span className={s.itemText}>
                            <span className={s.itemName} title={name}>{name}</span>
                            <span className={s.itemNote}>
                              {open} open · <span className={late > 0 ? s.late : undefined}>{late} late</span>
                            </span>
                          </span>
                          <Link to={`${base}?tab=all&owner=${agent.id}`} className={s.view} aria-label={`View ${agent.firstName}'s requests`}>
                            View
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <div className={s.cardFoot}>
                  <p className={s.footRow}>
                    <span>{isEcomdy ? "Unassigned escalations" : "Unassigned"} · <span className={s.num}>{data.unassigned}</span></span>
                    <Link
                      to={isEcomdy ? `${base}/escalated?stat=unassigned` : `${base}?tab=unassigned`}
                      className={s.seeAll}
                      aria-label={isEcomdy ? "Assign unassigned escalations" : "Assign unassigned requests"}
                    >
                      Assign
                    </Link>
                  </p>
                  {/* Settings is for admins only, so Agents don't get a link they can't use. */}
                  {session?.role === "admin" && (
                    <p className={s.footRow}>
                      <Link to={`${base}/settings`} className={s.seeAll}>Invite teammate</Link>
                    </p>
                  )}
                </div>
              </section>
            ) : <LoadingCard rows={2} />}

            <RecentActivity className={s.activity} />
          </div>
        </div>
      )}
    </main>
  );
}

// ---------- Your rating (banner, right side): this month (flip card) over last month ----------
const STARS = [5, 4, 3, 2, 1] as const;

/**
 * The signed-in person's own rating, for this side only (lib/requestInfo, fake numbers). No company name.
 * Front card (tilted -3deg on the wrapper, so tilt and flip don't fight): this month + change vs last month.
 * Its back: supported · rated, a 5★–1★ breakdown and the best topic. Flips on hover, keyboard focus, click/tap.
 * Behind it: "Last month", which fades out while the card is flipped so it never shows through.
 * Reduced motion: a cross-fade instead of the flip (CSS). Hidden for someone with no numbers yet.
 */
function YourRating() {
  const [pinned, setPinned] = useState(false);
  const mine = getPersonStats(me.side === "ecomdy" ? "ecomdy" : me.partnerId, me.agentId);
  if (!mine || mine.avgRating === null) return null;
  const change = ratingChange(mine);
  // Two lines on the card: "+0.2" over "vs last month" ("Same as" over "last month" when it didn't move).
  const changeText = change === null ? null
    : change === 0 ? ["Same as", "last month"]
    : [`${change > 0 ? "+" : "−"}${Math.abs(change).toFixed(1)}`, "vs last month"];
  const changeClass = change === null || change === 0 ? s.changeSame : change > 0 ? s.changeUp : s.changeDown;
  const most = Math.max(1, ...STARS.map((n) => mine.starBreakdown[n]));
  const label = [
    `Your rating this month: ${mine.avgRating.toFixed(1)} out of 5`,
    change === null ? "" : change === 0 ? ", same as last month" : `, ${change > 0 ? "up" : "down"} ${Math.abs(change).toFixed(1)} from last month`,
    `. Other side: ${mine.timesSupported} supported, ${mine.ratedCount} rated; `,
    STARS.map((n) => `${n} star${n === 1 ? "" : "s"}: ${mine.starBreakdown[n]}`).join(", "),
    `; best topic: ${mine.bestTopic}. Press to flip.`,
  ].join("");

  return (
    <div className={`${s.rateStack} ${pinned ? s.flipped : ""}`}>
      {mine.lastMonthRating !== null && (
        <div className={s.lastMonth}>
          <span className={s.lastValue}>{mine.lastMonthRating.toFixed(1)}</span>
          <span className={s.lastLabel}>Last month</span>
        </div>
      )}
      <div className={s.tilt}>
        <div role="button" tabIndex={0} className={s.flipper} aria-pressed={pinned} aria-label={label}
          onClick={() => setPinned((v) => !v)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPinned((v) => !v); } }}>
          <div className={`${s.face} ${s.faceFront}`} aria-hidden="true">
            <span className={s.starDot}>{starIcon}</span>
            <span className={s.frontText}>
              <span><b className={s.bigRating}>{mine.avgRating.toFixed(1)}</b> <span className={s.outOf}>/ 5</span></span>
              <span className={s.rateLabel}>Your rating · this month</span>
            </span>
            {changeText && <span className={`${s.change} ${changeClass}`}><b>{changeText[0]}</b><span>{changeText[1]}</span></span>}
          </div>
          <div className={`${s.face} ${s.faceBack}`} aria-hidden="true">
            <span className={s.backTitle}>{mine.timesSupported} supported · {mine.ratedCount} rated</span>
            <span className={s.bars}>
              {STARS.map((n) => (
                <span key={n} className={s.barRow}>
                  <span className={s.barStar}>{n}<span className={s.barStarIcon}>{starIcon}</span></span>
                  <span className={s.track}><span className={s.fill} style={{ width: `${(mine.starBreakdown[n] / most) * 100}%` }} /></span>
                  <span className={s.barCount}>{mine.starBreakdown[n]}</span>
                </span>
              ))}
            </span>
            <span className={s.rateLabel}>Best topic: {mine.bestTopic}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Chatbot rating tile (top of the right column; stat-tile style, no buttons) ----------
function ChatbotTile() {
  const stats = getOverviewStats(me.side === "ecomdy" ? "ecomdy" : me.partnerId);
  if (!stats) return null;
  const { avgRating, timesSupported } = stats.chatbot;
  return (
    <section className={s.botTile} aria-labelledby="ov-bot">
      <span className={s.botHead}>
        <span className={s.botIcon} aria-hidden="true">{starIcon}</span>
        <h2 id="ov-bot" className={s.botTitle}>Chatbot rating</h2>
      </span>
      <p className={s.botValue}>{avgRating === null ? "No ratings yet" : <>{avgRating.toFixed(1)} <span className={s.botOutOf}>/ 5</span></>}</p>
      <p className={s.botNote}>{timesSupported.toLocaleString("en-GB")} supported · {stats.period}</p>
    </section>
  );
}

// ---------- Needs attention ----------
function NeedsAttention({ data, isEcomdy, base }: { data: OverviewData; isEcomdy: boolean; base: string }) {
  const [assigning, setAssigning] = useState<ID | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flashId, flash] = useFlash(); // the row just assigned
  const toastError = usePresent(error);
  const now = new Date();

  // Same as the Inbox: take it; the store tells every screen, so the Overview re-reads by itself.
  async function assign(id: ID) {
    setAssigning(id);
    setError(null);
    try { await requests.assignToMe(id); flash(id); }
    catch (e) { setError(errorText(e)); }
    finally { setAssigning(null); }
  }

  return (
    <section className={s.attention} aria-labelledby="ov-attention">
      <div className={s.cardHead}>
        <h2 id="ov-attention" className={s.cardTitle}>
          Needs attention{" "}
          <span className={s.headCount}>
            <span className={data.lateCount > 0 ? s.late : undefined}>{data.lateCount} late</span> · {data.todayCount} due today
          </span>
        </h2>
        {/* The full list in the same order (reply deadline, late first). */}
        <Link to={isEcomdy ? `${base}/escalated` : `${base}?tab=all`} className={s.seeAll}>See all</Link>
      </div>
      {toastError.item && (
        <p key={toastError.item} className={`${s.attentionError} ${toastError.leaving ? "motion-leave" : "motion-toast"}`}
          role={toastError.leaving ? undefined : "alert"}>⚠ {toastError.item}</p>
      )}
      {data.attention.length === 0 ? (
        <p className={s.empty}>{isEcomdy ? "No open escalations right now." : "No open requests right now."}</p>
      ) : (
        <table className={`${s.attentionTable} ${isEcomdy ? s.withPartner : ""}`}>
          <caption className="sr-only">Open requests by reply deadline: late first, then due today, then the next ones due.</caption>
          {/* Column widths (the header row is screen-reader only, so the fixed layout takes them from here). */}
          <colgroup>
            <col className={s.colTitle} />
            {isEcomdy && <col className={s.colPartner} />}
            <col className={s.colProduct} />
            <col className={s.colStatus} />
            <col className={s.colOwner} />
            <col className={s.colDue} />
          </colgroup>
          <thead className="sr-only">
            <tr>
              <th scope="col">Request</th>
              {isEcomdy && <th scope="col">Partner</th>}
              <th scope="col">Product</th>
              <th scope="col">Status</th>
              <th scope="col">Owner</th>
              <th scope="col">Reply due</th>
            </tr>
          </thead>
          <tbody>
            {data.attention.map(({ row, partnerName, canAssign }) => {
              const owner = row.assigneeId === me.agentId && row.ownerLabel !== "—" ? `${row.ownerLabel} (you)` : row.ownerLabel;
              const due = replyDueText(row, now);
              return (
                <tr key={row.id} className={flashId === row.id ? "motion-flash" : undefined}>
                  <td>
                    {/* The title is cut with "…"; the #id never is. */}
                    <span className={s.attTitleCell}>
                      <Link to={`${base}/${isEcomdy ? "escalated" : "requests"}/${row.id}`} className={s.attTitle} title={row.title}>{row.title}</Link>
                      <span className={s.attId}>#{row.id}</span>
                    </span>
                  </td>
                  {isEcomdy && <td className={s.attMuted} title={partnerName ?? undefined}>{partnerName}</td>}
                  <td className={s.attMuted} title={row.productName}>{row.productName}</td>
                  <td><StatusPill status={row.status} /></td>
                  <td>
                    {canAssign ? (
                      <Button variant="secondary" className={s.small} loading={assigning === row.id} loadingLabel="Assigning…" onClick={() => assign(row.id)}>
                        Assign to me
                      </Button>
                    ) : owner}
                  </td>
                  <td className={s.attDue}>
                    {row.overdue
                      ? <strong className={s.late}>{due}<span className="sr-only"> (late)</span></strong>
                      : due}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

// ---------- Chart (full width): grouped bars, New + Solved per day ----------
/** SVG height: 14 for the numbers above the bars + 126 of bars + 16 for the day labels. Keeps the card under 260px. */
const CHART_H = 156;
const PAD_LEFT = 32, PAD_RIGHT = 8, TOP = 14, BOTTOM = 16;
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
 * New (main colour) and Solved (green) side by side for each day, Mon → today; later days get a faint 8px placeholder.
 * Hover or focus a day (each day is a focusable strip over the chart): its column lights up and a tooltip shows
 * "Wed · 5 new · 0 solved". Bars grow once on load (400ms, 40ms apart per day); reduced motion: instant (theme.css).
 * Screen readers: the SVG's aria-label summary, the hidden table, and each day strip's own label.
 */
function Chart({ title, week, solved }: { title: string; week: (number | null)[]; solved: (number | null)[] }) {
  const [boxRef, W] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const H = CHART_H;
  const base = H - BOTTOM;
  const max = Math.max(4, ...week.map((n) => n ?? 0), ...solved.map((n) => n ?? 0));
  const half = Math.ceil(max / 2);
  const top = half * 2; // 3 axis labels: 0, half, top
  const y = (n: number) => TOP + (base - TOP) * (1 - n / top);
  const slot = W > 0 ? (W - PAD_LEFT - PAD_RIGHT) / 7 : 0;
  const barW = Math.max(4, Math.min(BAR_MAX, (slot - PAIR_GAP - 16) / 2));
  const slotX = (i: number) => PAD_LEFT + i * slot;
  const pairX = (i: number) => slotX(i) + (slot - (barW * 2 + PAIR_GAP)) / 2;
  const todayIndex = week.reduce<number>((last, n, i) => (n !== null ? i : last), -1);
  const total = week.reduce<number>((a, n) => a + (n ?? 0), 0);
  const solvedTotal = solved.reduce<number>((a, n) => a + (n ?? 0), 0);
  // Busiest day: most new requests (the latest one on a tie). None while nothing has arrived.
  const busiest = total > 0 ? week.reduce<number>((best, n, i) => ((n ?? 0) >= (week[best] ?? 0) ? i : best), 0) : -1;
  const dayText = (i: number) => (week[i] === null ? `${WEEK_DAYS[i]} · not yet` : `${WEEK_DAYS[i]} · ${week[i]} new · ${solved[i] ?? 0} solved`);
  const summary = `${title} so far: ${total} new, ${solvedTotal} solved${busiest >= 0 ? `, busiest day ${WEEK_DAYS[busiest]}` : ""}. By day: ${WEEK_DAYS.map((d, i) => (week[i] === null ? `${d} not yet` : `${d} ${week[i]} new, ${solved[i] ?? 0} solved`)).join("; ")}.`;

  return (
    <section className={s.chartCard} aria-labelledby="ov-chart">
      <div className={s.cardHead}>
        <h2 id="ov-chart" className={s.cardTitle}>{title}</h2>
        <span className={s.legend} aria-hidden="true">
          <span className={s.legendItem}><span className={`${s.swatch} ${s.swatchNew}`} />New</span>
          <span className={s.legendItem}><span className={`${s.swatch} ${s.swatchSolved}`} />Solved</span>
        </span>
      </div>
      <p className={s.chartSummary}>
        <b>{total}</b> new · <b>{solvedTotal}</b> solved{busiest >= 0 && <> · busiest day: <b>{WEEK_DAYS[busiest]}</b></>}
      </p>
      <div ref={boxRef} className={s.chartBox} onMouseLeave={() => setActive(null)}>
        {W > 0 && (
          <>
            <svg className={s.chart} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} focusable="false">
              {active !== null && <rect className={s.dayHighlight} x={slotX(active)} y={0} width={slot} height={base} rx={8} />}
              {[0, half, top].map((v) => (
                <g key={v}>
                  <line className={s.grid} x1={PAD_LEFT} x2={W - PAD_RIGHT} y1={y(v)} y2={y(v)} strokeWidth="1" />
                  <text className={s.axis} x={PAD_LEFT - 10} y={y(v) + 4} textAnchor="end" fontSize="11">{v}</text>
                </g>
              ))}
              {WEEK_DAYS.map((d, i) => {
                const cx = slotX(i) + slot / 2;
                const label = (
                  <text key="day" className={i === todayIndex ? s.dayToday : week[i] === null ? s.axisFuture : s.axis}
                    x={cx} y={H - 4} textAnchor="middle" fontSize="11" fontWeight={i === todayIndex ? 700 : 400}>{d}</text>
                );
                if (week[i] === null) {
                  // Not yet: one faint 8px placeholder.
                  return <g key={d}><rect className={s.barFuture} x={pairX(i)} y={base - 8} width={barW * 2 + PAIR_GAP} height={8} rx={4} />{label}</g>;
                }
                const bars = [
                  { n: week[i]!, x: pairX(i), cls: s.barNew, text: s.valueNew },
                  { n: solved[i] ?? 0, x: pairX(i) + barW + PAIR_GAP, cls: s.barSolved, text: s.valueSolved },
                ];
                return (
                  <g key={d} style={{ "--i": i } as CSSProperties}>
                    {bars.map((b, k) => (
                      <g key={k}>
                        <path className={`${b.cls} ${s.grow}`} d={barPath(b.x, barW, y(b.n), base)} />
                        {/* The number above the bar, hidden at 0. */}
                        {b.n > 0 && <text className={`${b.text} ${s.valueIn}`} x={b.x + barW / 2} y={y(b.n) - 4} textAnchor="middle" fontSize="12" fontWeight="600">{b.n}</text>}
                      </g>
                    ))}
                    {label}
                  </g>
                );
              })}
            </svg>
            {/* One focusable strip per day over the chart: hover or Tab to it for the tooltip. */}
            <ul className={s.dayStrips} aria-label="Days this week">
              {WEEK_DAYS.map((d, i) => (
                <li key={d} tabIndex={0} className={s.dayHit} style={{ left: slotX(i), width: slot }} aria-label={dayText(i).replaceAll(" · ", ", ")}
                  onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive((a) => (a === i ? null : a))} />
              ))}
            </ul>
            {active !== null && (
              <span className={s.tooltip} aria-hidden="true"
                style={{ left: Math.min(Math.max(slotX(active) + slot / 2, 80), W - 80), top: Math.max(0, y(Math.max(week[active] ?? 0, solved[active] ?? 0)) - 44) }}>
                {dayText(active)}
              </span>
            )}
          </>
        )}
      </div>
      <table className="sr-only">
        <caption>{title}: requests per day</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">New</th><th scope="col">Solved</th></tr></thead>
        <tbody>
          {WEEK_DAYS.map((d, i) => (
            <tr key={d}><th scope="row">{d}</th><td>{week[i] ?? "Not yet"}</td><td>{solved[i] ?? "Not yet"}</td></tr>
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

function LoadingCard({ rows }: { rows: number }) {
  return (
    <div className={s.card} aria-hidden="true">
      <div className={s.cardHead}><span className={s.greyBar} /></div>
      <ul className={s.list}>
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className={s.item}>
            <span className={s.greyTile} />
            <span className={s.itemText}><span className={s.greyBar} /><span className={s.greyBarSmall} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- Count-up (banner mini stats) ----------
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Counts from 0 to the value once, 500ms ease-out, the first time it shows. Later changes just show the new number.
 * Screen readers get the final value straight away (the moving number is hidden from them; no live region).
 */
function CountUp({ value, className }: { value: number; className: string }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? value : 0));
  const done = useRef(reducedMotion());
  useEffect(() => {
    if (done.current) { setShown(value); return; }
    const start = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 500);
      setShown(Math.round(value * (1 - (1 - p) ** 3))); // ease-out
      if (p < 1) frame = requestAnimationFrame(tick);
      else done.current = true; // once only
    };
    frame = requestAnimationFrame(tick);
    // Cut short (unmount, or React's dev double-run): the next run starts over.
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <span className={className}>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}

// ---------- Mini stat icons (main colour on a 32px white circle) ----------
const icon = (d: ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const clockIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
const calendarIcon = icon(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>);
const starIcon = icon(<path fill="currentColor" d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6-4.5-4.2 6.1-.8z" />);
const personIcon = icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a8 8 0 0 1 16 0v1" /></>);
