import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { canAct } from "@shared/api";
import type { Agent, Appeal, Conversation, ID } from "@shared/types";
import { useShortcuts } from "../lib/keys";
import { me } from "../lib/me";
import { prefersReducedMotion, useMounted } from "../lib/motion";
import { firstCustomerMessage, nextAction, redLate, replyDueText, requestTitle, statusLabel, type InboxRow, type RequestStatus } from "../lib/requests";
import type { MenuAt } from "./Menu";
import { OwnerName } from "./OwnerName";
import { StatusPill } from "./StatusPill";
import { VeryLateBadge } from "./VeryLateBadge";
import { useLight } from "./WorkButton";
import s from "./SplitView.module.css";

/**
 * "Table | Split" view for the request lists (Inbox, Ecomdy Inbox, Escalated).
 * Split: the list on the left (a listbox: Up/Down selects, Enter opens) and a preview of the selected request
 * on the right, in the main colour. Below 1100px the preview hides and a row opens the request, like Table.
 * The rows come in already filtered and sorted by the page, so tabs, filters, stat tiles and sort work the same.
 */

// ---------- Saved choice (this browser) ----------

export type ListView = "table" | "split";
const VIEW_KEY = "admin-list-view";
const viewListeners = new Set<() => void>();

function readView(): ListView {
  try {
    return localStorage.getItem(VIEW_KEY) === "split" ? "split" : "table";
  } catch {
    return "table";
  }
}

let currentView: ListView = readView();

function applyView(v: ListView) {
  currentView = v;
  try { localStorage.setItem(VIEW_KEY, v); } catch { /* private mode: the choice lasts this visit only */ }
  viewListeners.forEach((fn) => fn());
}

/** Just what we use of the View Transitions API (not in every browser, so everything is optional). */
type Transition = { finished: Promise<unknown>; ready: Promise<unknown>; skipTransition: () => void };
type DocWithTransitions = Document & { startViewTransition?: (update: () => void) => Transition };
let running: Transition | null = null;

/**
 * Switch Table ⇄ Split with a View Transition: the list morphs between full width and the left column,
 * the preview slides in / out (timings: "List view switch" in ../theme.css). <html data-list-vt="split|table">
 * says which way it's going while it runs. No API support or reduced motion: it switches at once.
 * A click while one runs ends that one at once and starts the new one, so fast clicking can't break the layout.
 */
function switchView(v: ListView) {
  if (v === currentView) return;
  const doc = document as DocWithTransitions;
  if (typeof doc.startViewTransition !== "function" || prefersReducedMotion()) { applyView(v); return; }
  running?.skipTransition();
  const root = document.documentElement;
  root.dataset.listVt = v;
  // flushSync: React draws the new view inside the callback, so the browser snapshots the finished layout.
  const t = doc.startViewTransition(() => flushSync(() => applyView(v)));
  running = t;
  t.ready.catch(() => { /* skipped or not possible: the view has still changed */ });
  t.finished.catch(() => {}).finally(() => {
    if (running !== t) return; // a newer switch owns the attribute now
    running = null;
    delete root.dataset.listVt;
  });
}

/** Table (default) or Split, remembered for this browser. Changing it animates (see switchView). */
export function useListView(): [ListView, (v: ListView) => void] {
  const view = useSyncExternalStore((fn) => { viewListeners.add(fn); return () => { viewListeners.delete(fn); }; }, () => currentView);
  return [view, switchView];
}

/** Table: the class that lets the list morph into Split's left column (put it on the table card / empty box). */
export const listMorphClass = s.vtList;

/** The small segmented control next to the tabs. */
export function ViewSwitch({ view, onChange }: { view: ListView; onChange: (v: ListView) => void }) {
  return (
    <div className={s.switch} role="group" aria-label="View" data-view={view}>
      {/* The highlighted part: one shape that slides to the chosen option. */}
      <span className={s.thumb} aria-hidden="true" />
      <button type="button" className={`${s.switchBtn} ${s.vtTableBtn}`} aria-pressed={view === "table"} onClick={() => onChange("table")}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M3 15h18" />
        </svg>
        Table
      </button>
      <button type="button" className={`${s.switchBtn} ${s.vtSplitBtn}`} aria-pressed={view === "split"} onClick={() => onChange("split")}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M10 4v16" />
        </svg>
        Split
      </button>
    </div>
  );
}

// ---------- Helpers ----------

const WIDE = "(min-width: 1100px)";
function useWide(): boolean {
  return useSyncExternalStore(
    (fn) => { const m = window.matchMedia(WIDE); m.addEventListener("change", fn); return () => m.removeEventListener("change", fn); },
    () => window.matchMedia(WIDE).matches,
  );
}

/** Same letter as the table's product tile. */
const tileLetter = (product: string, title: string) =>
  (product.match(/[\p{L}\p{N}]/u) ?? title.match(/[\p{L}\p{N}]/u) ?? ["?"])[0].toUpperCase();

/** Contrast of white on a colour (WCAG). Below 4.5:1, text on the main colour turns dark. */
function whiteContrast(color: string): number {
  const hex = color.trim().replace("#", "");
  let rgb: number[] | null = null;
  if (/^[0-9a-f]{6}$/i.test(hex)) rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  else if (/^[0-9a-f]{3}$/i.test(hex)) rgb = [0, 1, 2].map((i) => parseInt(hex[i] + hex[i], 16));
  else {
    const m = color.match(/\d+(\.\d+)?/g);
    if (m && m.length >= 3) rgb = m.slice(0, 3).map(Number);
  }
  if (!rgb) return 21;
  const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

/** List rows: a small status dot + the status word (real text, so colour is never the only signal). Late stays the loud one. */
const StatusDot = ({ status }: { status: RequestStatus }) => (
  <span className={s.status}><span className={`${s.dot} ${s[`dot_${status}`]}`} aria-hidden="true" />{statusLabel[status]}</span>
);


// ---------- Split view ----------

export interface SplitRow extends InboxRow {
  conversation: Conversation;
  /** Ecomdy Escalated: whose customer it is. */
  partnerName?: string;
}

export function SplitView({ rows, team, appeals, now, hrefFor, backSearch, notify, onRowMenu, empty, whyText, titleDot, metaAfter }: {
  rows: SplitRow[];
  team: Agent[];
  appeals?: Map<ID, Appeal>;
  now: Date;
  hrefFor: (id: ID) => string;
  backSearch: string;
  notify: (text: string) => void;
  /** Right-click on a request. */
  onRowMenu?: (c: Conversation, at: MenuAt) => void;
  /** Shown in the list when the tab has no requests (e.g. "No requests match these filters." + Clear filters). */
  empty: ReactNode;
  /** Ecomdy Escalated: an Escalated row shows this reason as plain text instead of its (repeated) status pill. */
  whyText?: (row: SplitRow) => string;
  /** Inbox only: something before each title in the list (the chatbot knowledge dot). */
  titleDot?: (row: SplitRow) => ReactNode;
  /** Something after the #id · product line (the urgency pill). */
  metaAfter?: (row: SplitRow) => ReactNode;
}) {
  const navigate = useNavigate();
  const wide = useWide();
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [light, setLight] = useState(false);
  const [pickedId, setPickedId] = useState<ID | null>(null);
  const lastIndex = useRef(0);
  const mounted = useMounted(); // the first preview comes in with the view switch (theme.css), not its own fade

  // The picked row, or (if it left the list, e.g. solved out of Mine) the row now in its place. First row on open.
  let index = rows.findIndex((r) => r.id === pickedId);
  if (index < 0) index = Math.min(lastIndex.current, rows.length - 1);
  lastIndex.current = Math.max(0, index);
  const selected = index >= 0 ? rows[index] : null;

  const open = useCallback((id: ID) => navigate(hrefFor(id), { state: { from: backSearch } }), [navigate, hrefFor, backSearch]);

  // A light partner colour: dark text on it (contrast stays 4.5:1 or more).
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (el) setLight(whiteContrast(getComputedStyle(el).getPropertyValue("--color-main")) < 4.5);
  }, []);

  // Both sides fill the space under the tabs, down to the bottom of the screen (wide only).
  // Min height: if the preview needs more room (short screens), the row grows to fit it and the list scrolls.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const fit = () => {
      if (!window.matchMedia(WIDE).matches) { el.style.minHeight = ""; return; }
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.minHeight = `${Math.max(360, window.innerHeight - top - 32)}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    const ro = new ResizeObserver(fit);
    if (el.parentElement) ro.observe(el.parentElement);
    return () => { window.removeEventListener("resize", fit); ro.disconnect(); };
  }, [wide]);

  // The selected background slides to the selected row; the selected row stays in view inside the list.
  const [highlight, setHighlight] = useState<{ y: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const list = listRef.current;
    const opt = selected ? list?.querySelector<HTMLElement>(`[data-id="${CSS.escape(selected.id)}"]`) : null;
    if (!list || !opt) { setHighlight(null); return; }
    setHighlight({ y: opt.offsetTop, h: opt.offsetHeight });
    const box = list.parentElement!;
    const top = opt.offsetTop + list.offsetTop;
    if (top < box.scrollTop) box.scrollTop = top - 12;
    else if (top + opt.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + opt.offsetHeight - box.clientHeight + 12;
  }, [selected?.id, rows.length, wide]);
  const [slide, setSlide] = useState(false);
  useEffect(() => {
    if (!highlight || slide) return;
    const t = requestAnimationFrame(() => setSlide(true)); // no slide on first paint
    return () => cancelAnimationFrame(t);
  }, [highlight, slide]);

  // J / K, like the table (the other keys: useListKeys).
  useShortcuts((e) => {
    const step = /^j$/i.test(e.key) ? 1 : /^k$/i.test(e.key) ? -1 : 0;
    if (!step || !rows.length) return;
    e.preventDefault();
    setPickedId(rows[Math.max(0, Math.min(rows.length - 1, index + step))].id);
  });

  function onKey(e: KeyboardEvent<HTMLUListElement>) {
    if (!rows.length) return;
    let next = index;
    if (e.key === "ArrowDown") next = Math.min(rows.length - 1, index + 1);
    else if (e.key === "ArrowUp") next = Math.max(0, index - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = rows.length - 1;
    else if (e.key === "Enter" && selected) { e.preventDefault(); open(selected.id); return; }
    else return;
    e.preventDefault();
    setPickedId(rows[next].id);
  }

  async function copyLink(id: ID) {
    try {
      await navigator.clipboard.writeText(new URL(hrefFor(id), window.location.origin).toString());
      notify("Link copied");
    } catch {
      notify("Couldn't copy the link. Use Open in new tab instead.");
    }
  }

  const onMain = light ? { "--on-main": "#1f2937", "--on-main-rgb": "31 41 55" } : { "--on-main": "#ffffff", "--on-main-rgb": "255 255 255" };

  return (
    <div ref={rootRef} className={`${s.split} ${wide ? "" : s.narrow}`} style={onMain as CSSProperties}>
      <div className={`${s.listCard} ${s.vtList}`}>
        {rows.length === 0 ? (
          <div className={s.listEmpty}>{empty}</div>
        ) : (
          <ul
            ref={listRef}
            className={s.list}
            role="listbox"
            data-keys
            tabIndex={0}
            aria-label={wide ? "Requests. Up and Down to preview, Enter to open." : "Requests. Enter to open."}
            aria-activedescendant={selected ? `split-opt-${selected.id}` : undefined}
            onKeyDown={onKey}
          >
            {highlight && (
              <span aria-hidden="true" className={`${s.highlight} row-selected ${slide ? s.slide : ""}`}
                style={{ transform: `translateY(${highlight.y}px)`, height: highlight.h }} />
            )}
            {rows.map((r) => {
              const isSel = r.id === selected?.id;
              const late = redLate(r); // every late row: bold red
              return (
                <li
                  key={r.id}
                  id={`split-opt-${r.id}`}
                  data-id={r.id}
                  data-row={r.id}
                  role="option"
                  aria-selected={isSel}
                  className={`${s.option} ${isSel ? `${s.selected} ${s.vtSelected}` : ""}`}
                  onClick={() => (wide ? setPickedId(r.id) : open(r.id))}
                  onDoubleClick={() => open(r.id)}
                  onContextMenu={(e) => {
                    if (!onRowMenu) return;
                    e.preventDefault();
                    if (wide) setPickedId(r.id);
                    onRowMenu(r.conversation, { x: e.clientX, y: e.clientY });
                  }}
                >
                  <span className={s.tile} aria-hidden="true">{tileLetter(r.productName, r.title)}</span>
                  <span className={s.text}>
                    {titleDot ? (
                      <span className={s.titleLine}>{titleDot(r)}<span className={s.title} title={r.title}>{r.title}</span></span>
                    ) : (
                      <span className={s.title} title={r.title}>{r.title}</span>
                    )}
                    {metaAfter ? (
                      <span className={s.metaLine}>
                        <span className={s.meta} title={`#${r.id} · ${r.productName}`}>#{r.id} · {r.productName}</span>
                        {/* The urgency keeps its own colour, also on the selected (light) row. */}
                        <span className={s.metaAfter}>{metaAfter(r)}</span>
                      </span>
                    ) : (
                      <span className={s.meta} title={`#${r.id} · ${r.productName}`}>#{r.id} · {r.productName}</span>
                    )}
                  </span>
                  <span className={s.side}>
                    {/* Escalated page: the reason replaces the Escalated pill; other statuses keep their pill there. */}
                    {whyText
                      ? r.status === "escalated"
                        ? <span className={s.why}><span className="sr-only">Escalated: </span>{whyText(r)}</span>
                        : <StatusPill status={r.status} />
                      : <StatusDot status={r.status} />}
                    <VeryLateBadge show={r.veryLate} />
                    {!r.done && (
                      <span className={late ? s.dueLate : s.due}>
                        {replyDueText(r, now)}{late && <span className="sr-only"> (late)</span>}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {wide && (
        <section className={s.preview} aria-label="Request preview" aria-live="polite">
          {selected ? (
            <Preview key={selected.id} animate={mounted.current} row={selected} team={team} appeals={appeals} now={now} href={hrefFor(selected.id)}
              backSearch={backSearch} onCopy={() => copyLink(selected.id)} />
          ) : (
            <p className={s.previewEmpty}>Nothing here. Pick another tab.</p>
          )}
        </section>
      )}
    </div>
  );
}

function Preview({ animate, row, team, appeals, now, href, backSearch, onCopy }: {
  animate: boolean; row: SplitRow; team: Agent[]; appeals?: Map<ID, Appeal>; now: Date; href: string; backSearch: string;
  onCopy: () => void;
}) {
  const c = row.conversation;
  const appeal = c.appealId ? appeals?.get(c.appealId) : undefined;
  const late = redLate(row); // every late row: bold red
  const due = row.done ? "Solved" : replyDueText(row, now);
  const first = firstCustomerMessage(c);
  // Handled by the other team (e.g. a partner looking at a request Ecomdy took): nothing to do here but look.
  const viewOnly = row.status === "escalated" && !canAct(me, c);
  // One main button: Open request (outline when view only). Every request already has an owner (auto-assign).
  const light = useLight<HTMLAnchorElement>(!viewOnly);
  const [fade] = useState(animate); // decided once, so a later re-render never replays it

  return (
    // Fades in and moves up 6px (150ms) when the selection changes; instant with reduced motion.
    <div className={`${s.previewBody}${fade ? " motion-new" : ""}`} style={fade ? { animationDuration: "var(--motion-fast)" } : undefined}>
      <div className={s.top}>
        <div className={s.idBlock}>
          <p className={s.label}>Request details</p>
          <div className={s.idLine}>
            <h2 className={s.id}>#{row.id}</h2>
            <span className={s.pillOnMain}><StatusPill status={row.status} note={row.accountNote} full /></span>
          </div>
        </div>
        <dl className={s.people}>
          <div>
            <dt className={s.label}>Customer</dt>
            <dd className={s.email}>
              {/* Email is optional: "No email" when the customer gave none. */}
              {row.email && <span title={row.email}>{row.email}</span>}
              {!row.email ? (
                <span className={s.notFound}>No email</span>
              ) : row.emailVerified ? (
                <span className={s.tick}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                  <span className="sr-only">Email verified</span>
                </span>
              ) : (
                <span className={s.notFound}><span aria-hidden="true">⚠ </span>not found</span>
              )}
            </dd>
          </div>
          {row.partnerName && (
            <div>
              <dt className={s.label}>Partner</dt>
              <dd>{row.partnerName}</dd>
            </div>
          )}
        </dl>
      </div>

      <p className={s.previewTitle}>{row.title}</p>

      <dl className={s.tiles}>
        <div className={s.tileBox}>
          <dt className={s.label}>Reply due</dt>
          <dd className={s.tileValue}>
            {late ? <span className={s.latePill}>{due}<span className="sr-only"> (late)</span></span> : due}
          </dd>
        </div>
        <div className={s.tileBox}>
          <dt className={s.label}>Owner</dt>
          <dd className={s.tileValue}><OwnerName row={row} /></dd>
        </div>
        <div className={s.tileBox}>
          <dt className={s.label}>Product</dt>
          <dd className={s.tileValue}>{row.productName}</dd>
        </div>
      </dl>

      <div className={s.summary}>
        <p className={s.label}>Chatbot summary</p>
        {c.summary ? <p>{c.summary}</p> : <p><strong>{requestTitle(c)}</strong>{first && <> · “{first}”</>}</p>}
      </div>

      <p className={s.next}><span className={s.label}>Next action</span>{nextAction(me, c, team, appeal)}</p>

      <div className={s.bar}>
        <div className={s.iconBtns}>
          <button type="button" className={s.iconBtn} onClick={onCopy} aria-label="Copy link" data-tip="Copy link">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
            </svg>
          </button>
          {/* rel="opener": the new tab keeps this tab's sign-in (sessionStorage is copied). */}
          <a className={s.iconBtn} href={href} target="_blank" rel="opener" aria-label="Open in new tab" data-tip="Open in new tab">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
            </svg>
          </a>
        </div>
        <div className={s.actions}>
          {viewOnly && <span className={s.viewOnly}><span aria-hidden="true">🔒 </span>View only</span>}
          <Link to={href} state={{ from: backSearch }} className={viewOnly ? s.outlineBtn : `${s.primaryBtn} ${light.className}`} {...light.props}>Open request</Link>
        </div>
      </div>
    </div>
  );
}
