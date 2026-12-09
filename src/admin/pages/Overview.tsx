import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@shared/components";
import type { ID } from "@shared/types";
import { StatusPill } from "../components/StatusPill";
import { basePath, me } from "../lib/me";
import { loadOverview, WEEK_DAYS, type OverviewData } from "../lib/overview";
import { useSession } from "../lib/session";
import { replyDueText } from "../lib/requests";
import { requests, useRequestsVersion } from "../lib/store";
import s from "./Overview.module.css";

/**
 * Overview (both sides): a dashboard above the lists. Every number links to the list it came from,
 * and uses the same rules, so they always match. Login still lands on the Inbox.
 * Colours: only the main colour (and tints mixed from it), white, greys, and red for late numbers.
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
      </section>

      {state.kind === "error" && (
        <div className={s.error} role="alert">
          <p>⚠ Couldn't load the overview. {state.message}</p>
          <Button variant="secondary" onClick={reload}>Retry</Button>
        </div>
      )}

      {state.kind === "loading" && <Loading />}

      {data && (
        <>
          <NeedsAttention data={data} isEcomdy={isEcomdy} base={base} />

          <div className={s.columns}>
            {/* Column 1 */}
            <section className={s.card} aria-labelledby="ov-list">
              <div className={s.cardHead}>
                <h2 id="ov-list" className={s.cardTitle}>{isEcomdy ? "Escalations by partner" : "Top topics this week"}</h2>
                <Link to={isEcomdy ? `${base}/escalated` : `${base}?tab=all`} className={s.seeAll}>See all</Link>
              </div>
              {data.list.length === 0 ? (
                <p className={s.empty}>{isEcomdy ? "No open escalations right now." : "No new requests this week."}</p>
              ) : (
                <ul className={s.list}>
                  {data.list.map((r) => (
                    <li key={r.id} className={s.item}>
                      <span className={s.tileLight} aria-hidden="true">{r.name.charAt(0).toUpperCase()}</span>
                      <span className={s.itemText}>
                        <span className={s.itemName}>{r.name}</span>
                        <span className={s.itemNote}>{r.note}</span>
                      </span>
                      <Link
                        to={isEcomdy ? `${base}/escalated?partner=${r.id}` : `${base}?tab=all&product=${r.id}`}
                        className={s.pill}
                        aria-label={`View ${r.name} requests`}
                      >
                        View
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className={s.cardFoot}>
                {isEcomdy ? (
                  <p className={s.footRow}>
                    <span>Questions the chatbot missed</span>
                    <Link to={`${base}/common-issues`} className={s.seeAll}>Common issues</Link>
                  </p>
                ) : (
                  <p className={s.footRow}>
                    <span><span className={s.num}>{data.missed}</span> {data.missed === 1 ? "question" : "questions"} the chatbot couldn't answer</span>
                    <Link to={`${base}/library?review=1`} className={s.seeAll} aria-label="Review the questions the chatbot couldn't answer">Review</Link>
                  </p>
                )}
              </div>
            </section>

            {/* Column 2 */}
            <section className={s.stack} aria-labelledby="ov-week">
              <h2 id="ov-week" className="sr-only">This week</h2>
              <Chart week={data.week} solved={data.solvedWeek} />
              <div className={s.tiles}>
                {data.tiles.map((t) => (
                  <div key={t.label} className={s.tileStatLight}>
                    <span className={s.tileValue}>{t.value}</span>
                    <span className={s.tileLabel}>{t.label}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Column 3 */}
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
                          <span className={s.itemName}>{name}</span>
                          <span className={s.itemNote}>
                            {open} open · <span className={late > 0 ? s.late : undefined}>{late} late</span>
                          </span>
                        </span>
                        <Link to={`${base}?tab=all&owner=${agent.id}`} className={s.outline} aria-label={`View ${agent.firstName}'s requests`}>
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
          </div>
        </>
      )}
    </main>
  );
}

// ---------- Needs attention ----------
function NeedsAttention({ data, isEcomdy, base }: { data: OverviewData; isEcomdy: boolean; base: string }) {
  const [assigning, setAssigning] = useState<ID | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = new Date();

  // Same as the Inbox: take it; the store tells every screen, so the Overview re-reads by itself.
  async function assign(id: ID) {
    setAssigning(id);
    setError(null);
    try { await requests.assignToMe(id); }
    catch (e) { setError(errorText(e)); }
    finally { setAssigning(null); }
  }

  const total = data.attentionTotal;
  return (
    <section className={s.attention} aria-labelledby="ov-attention">
      <div className={s.cardHead}>
        <h2 id="ov-attention" className={s.cardTitle}>
          Needs attention <span className={s.headCount}>{total} {total === 1 ? "request" : "requests"}</span>
        </h2>
        <Link to={isEcomdy ? `${base}/escalated?stat=late` : `${base}?tab=all&stat=late`} className={s.seeAll}>See all</Link>
      </div>
      {error && <p className={s.attentionError} role="alert">⚠ {error}</p>}
      {data.attention.length === 0 ? (
        <p className={s.empty}>Nothing late or due today.</p>
      ) : (
        <table className={`${s.attentionTable} ${isEcomdy ? s.withPartner : ""}`}>
          <caption className="sr-only">Late requests first, then requests due today.</caption>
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
                <tr key={row.id}>
                  <td>
                    {/* The title is cut with "…"; the #id never is. */}
                    <span className={s.attTitleCell}>
                      <Link to={`${base}/${isEcomdy ? "escalated" : "requests"}/${row.id}`} className={s.attTitle} title={row.title}>{row.title}</Link>
                      <span className={s.attId}>#{row.id}</span>
                    </span>
                  </td>
                  {isEcomdy && <td className={s.attMuted}>{partnerName}</td>}
                  <td className={s.attMuted}>{row.productName}</td>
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
                      ? <strong className={s.late}>⚠ {due}<span className="sr-only"> (late)</span></strong>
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

// ---------- Chart ----------
const PAD_LEFT = 28, PAD_RIGHT = 12, TOP = 26, BOTTOM = 22;
const DOT_R = 4.5;

/** Gentle curve through the points (Catmull-Rom, low tension), kept between the top and the 0 line. */
function smoothPath(pts: (readonly [number, number])[], minY: number, maxY: number): string {
  if (pts.length < 2) return "";
  const k = 0.18;
  const clamp = (v: number) => Math.min(maxY, Math.max(minY, v));
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) * k, clamp(p1[1] + (p2[1] - p0[1]) * k)];
    const c2 = [p2[0] - (p3[0] - p1[0]) * k, clamp(p2[1] - (p3[1] - p1[1]) * k)];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/** The chart box's size in pixels, so the SVG fills the space without stretching the text. */
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((old) => (Math.round(width) === old.w && Math.round(height) === old.h ? old : { w: Math.round(width), h: Math.round(height) }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

function Chart({ week, solved }: { week: (number | null)[]; solved: (number | null)[] }) {
  const [boxRef, { w: W, h: H }] = useSize<HTMLDivElement>();
  const max = Math.max(4, ...week.map((n) => n ?? 0), ...solved.map((n) => n ?? 0));
  const step = Math.ceil(max / 4);
  const top = step * 4;
  const x = (i: number) => PAD_LEFT + (i * (W - PAD_LEFT - PAD_RIGHT)) / 6;
  const y = (n: number) => TOP + (H - TOP - BOTTOM) * (1 - n / top);
  const pts = (list: (number | null)[]) => list.flatMap((n, i) => (n === null ? [] : [[x(i), y(n)] as const]));
  const newPts = pts(week);
  const solvedPts = pts(solved);
  const todayIndex = week.reduce<number>((last, n, i) => (n !== null ? i : last), -1);
  const total = week.reduce<number>((a, n) => a + (n ?? 0), 0);
  const solvedTotal = solved.reduce<number>((a, n) => a + (n ?? 0), 0);
  const summary = `This week so far: ${total} new, ${solvedTotal} solved. New by day: ${week.map((n, i) => `${WEEK_DAYS[i]} ${n ?? "not yet"}`).join(", ")}.`;
  return (
    <div className={s.chartCard}>
      <div className={s.cardHead}>
        <h3 className={s.chartTitle}>Requests this week</h3>
        <span className={s.legend} aria-hidden="true">
          <span className={s.legendItem}><svg width="16" height="8"><line className={s.lineNew} x1="0" x2="16" y1="4" y2="4" strokeWidth="2.5" /></svg>New</span>
          <span className={s.legendItem}><svg width="16" height="8"><line className={s.lineSolved} x1="0" x2="16" y1="4" y2="4" strokeWidth="2" strokeDasharray="4 3" /></svg>Solved</span>
        </span>
      </div>
      <div ref={boxRef} className={s.chartBox}>
        {W > 0 && H > 0 && (
          <svg className={s.chart} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} focusable="false">
            {[0, 1, 2, 3, 4].map((g) => (
              <line key={g} className={s.grid} x1={PAD_LEFT} x2={W - PAD_RIGHT} y1={y(g * step)} y2={y(g * step)} strokeWidth="1" />
            ))}
            {[0, step * 2, top].map((v) => (
              // In the left gutter, right-aligned, clear of the lines.
              <text key={v} className={s.axis} x={PAD_LEFT - 8} y={y(v) + 4} textAnchor="end" fontSize="11">{v}</text>
            ))}
            {/* Solved: always drawn (flat on the 0 line when nothing's solved), never labelled. Fades in after New. */}
            {solvedPts.length > 1 && <path className={`${s.lineSolved} ${s.fadeIn}`} d={smoothPath(solvedPts, TOP, y(0))} fill="none" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />}
            {/* New: draws left to right once (pathLength 1 makes the dash animation length-independent). */}
            {newPts.length > 1 && <path className={`${s.lineNew} ${s.draw}`} pathLength={1} d={smoothPath(newPts, TOP, y(0))} fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
            {todayIndex >= 0 && (
              <g className={s.appear}>
                <circle className={s.dot} cx={x(todayIndex)} cy={y(week[todayIndex]!)} r={DOT_R} />
                {/* 8px above the dot's top edge. */}
                <text className={s.todayValue} x={x(todayIndex)} y={y(week[todayIndex]!) - DOT_R - 8} textAnchor="middle" fontSize="12" fontWeight="700">{week[todayIndex]}</text>
              </g>
            )}
            {WEEK_DAYS.map((d, i) => (
              <text key={d} className={week[i] === null ? s.axisFuture : s.axis} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11">{d}</text>
            ))}
          </svg>
        )}
      </div>
      <table className="sr-only">
        <caption>Requests per day this week</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">New</th><th scope="col">Solved</th></tr></thead>
        <tbody>
          {WEEK_DAYS.map((d, i) => (
            <tr key={d}><th scope="row">{d}</th><td>{week[i] ?? "Not yet"}</td><td>{solved[i] ?? "Not yet"}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- Loading: grey placeholders the same size as each card ----------
function Loading() {
  const rows = (n: number) => (
    <ul className={s.list} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className={s.item}>
          <span className={s.greyTile} />
          <span className={s.itemText}><span className={s.greyBar} /><span className={s.greyBarSmall} /></span>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <span className="sr-only" role="status">Loading the overview…</span>
      <div className={s.attention} aria-hidden="true">
        <div className={s.cardHead}><span className={s.greyBar} /></div>
        {Array.from({ length: 5 }, (_, i) => <span key={i} className={s.greyRow} />)}
      </div>
      <div className={s.columns} aria-busy="true">
        <div className={s.card}><div className={s.cardHead}><span className={s.greyBar} /></div>{rows(3)}</div>
        <div className={s.stack} aria-hidden="true">
          <div className={`${s.chartCard} ${s.greyCard}`} />
          <div className={s.tiles}><div className={`${s.tileStatLight} ${s.greyCard}`} /><div className={`${s.tileStatLight} ${s.greyCard}`} /></div>
        </div>
        <div className={s.card}><div className={s.cardHead}><span className={s.greyBar} /></div>{rows(2)}</div>
      </div>
    </>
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

// ---------- Mini stat icons (main colour on a white circle) ----------
const icon = (d: ReactNode) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const clockIcon = icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
const calendarIcon = icon(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>);
const personIcon = icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a8 8 0 0 1 16 0v1" /></>);
