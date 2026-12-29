import { useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useMounted } from "../lib/motion";
import { statLabel, type StatId } from "../lib/stats";
import s from "./StatCards.module.css";

/**
 * Stat tiles above a list (Inbox, Common issues), dashboard "asset card" style:
 * plain white with a soft shadow; number + label; an icon square and a short note at the bottom, in the tile's colour.
 * On hover (and keyboard focus) a tile glows in its own colour and lifts 2px.
 * Tiles with an `id` filter the list (a real button, aria-pressed when on: the glow stays, with a 2px border);
 * one without is plain info (Avg first reply, the Common issues tiles). A tile with `to` is a link (Overview: opens the list).
 * `compact` (Inbox): a little shorter, so the list starts higher.
 */
export interface StatCard {
  id?: StatId;
  label: string;
  value: string | number;
  /** Short note at the bottom right, e.g. "Oldest 3h late". Left out when the data has nothing to say. */
  note?: string;
  /** Icon for an info tile (no `id`). Default: the speech bubble. */
  icon?: ReactNode;
  /** Link to the list the number came from (Overview). */
  to?: string;
}

/** Colour by meaning: late / urgent = red (grey at 0), solved = green, the rest = main colour. */
function toneOf(c: StatCard): string {
  if (c.id === "late" || c.id === "urgent") return Number(c.value) > 0 ? s.red : s.grey;
  if (c.id === "solved") return s.green;
  return s.main;
}

export function StatCards({ cards, active = null, onToggle, className, compact = false }: { cards: StatCard[]; active?: StatId | null; onToggle?: (id: StatId) => void; className?: string; compact?: boolean }) {
  const mounted = useMounted(); // no fade on the first paint, only on changes
  return (
    <div className={[s.tiles, compact && s.compact, className].filter(Boolean).join(" ")} style={tileCount(cards.length)} role="group" aria-label="Summary">
      {cards.map((c) => {
        const body = (
          <>
            {/* Number with the icon on its right; then the label, and the hint right under it. */}
            <span className={s.head}>
              {/* key: a changed number (e.g. after a reassign) fades in quickly. */}
              <ChangeFade key={String(c.value)} animate={mounted.current} className={s.value}>{c.value}</ChangeFade>
              <span className={s.iconBox} aria-hidden="true">{c.id ? icons[c.id] : c.icon ?? icons.reply}</span>
            </span>
            <span className={s.label}>{c.label}</span>
            {c.note && <span className={s.note} title={c.note}>{c.note}</span>}
          </>
        );
        const cls = `${s.tile} ${toneOf(c)}`;
        if (c.to) return <Link key={c.label} to={c.to} className={`${cls} ${s.clickable} ${s.link}`}>{body}</Link>;
        return c.id && onToggle ? (
          <button key={c.label} type="button" className={`${cls} ${s.clickable}`} aria-pressed={active === c.id} onClick={() => onToggle(c.id!)}>
            {body}
          </button>
        ) : (
          <div key={c.label} className={cls}>{body}</div>
        );
      })}
    </div>
  );
}

/** How many tiles sit side by side on a wide screen (4 on the request lists, 3 on Common issues). */
const tileCount = (n: number) => ({ "--tile-count": Math.min(n, 4) }) as CSSProperties;

/** Remounted (by key) when the number changes; fades in only if the tiles were already on screen. */
function ChangeFade({ className, animate, children }: { className: string; animate: boolean; children: ReactNode }) {
  // Decided once, when this number appears: a later re-render (e.g. Table ⇄ Split) must not replay the fade.
  const [fade] = useState(animate);
  return <span className={fade ? `${className} motion-fade` : className}>{children}</span>;
}

/** Grey tiles the same size, so nothing jumps when the data arrives. */
export function StatCardsLoading({ labels, compact = false }: { labels: string[]; compact?: boolean }) {
  return (
    <div className={compact ? `${s.tiles} ${s.compact}` : s.tiles} style={tileCount(labels.length)} aria-hidden="true">
      {labels.map((label) => (
        <div key={label} className={`${s.tile} ${s.loading}`}>
          <span className={s.head}><span className={s.bar} /><span className={s.iconBox} /></span>
          <span className={s.label}>{label}</span>
          <span className={s.note}>&nbsp;</span>
        </div>
      ))}
    </div>
  );
}

/** "Showing: Late now ✕" above the list. */
export function StatChip({ id, onClear, leaving = false }: { id: StatId; onClear: () => void; leaving?: boolean }) {
  // Fades in when a filter is set; `leaving` = fading out after it's cleared (can't be clicked then).
  return (
    <p className={`${s.chipRow} ${leaving ? "motion-leave" : "motion-fade"}`} aria-hidden={leaving || undefined}>
      <button type="button" className={s.chip} onClick={onClear} aria-label={`Showing: ${statLabel[id]}. Clear this filter`}>
        Showing: {statLabel[id]}<span className={s.x} aria-hidden="true">✕</span>
      </button>
    </p>
  );
}

// ---------- Icons (24×24, 2px stroke, the tile's colour) ----------
const svg = (children: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

/** Common issues tiles. */
export const statIcons = {
  requests: svg(<><path d="M4 4h16v12H8l-4 4Z" /><path d="M8 9h8M8 12h5" /></>),
  topics: svg(<><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="3.5" cy="6" r="1" /><circle cx="3.5" cy="12" r="1" /><circle cx="3.5" cy="18" r="1" /></>),
  bot: svg(<><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4v4M9 14h.01M15 14h.01" /></>),
};

const icons: Record<StatId | "reply", ReactNode> = {
  urgent: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5h.01" /></>),
  waiting: svg(<><circle cx="12" cy="12" r="9" /><path d="M10 9v6M14 9v6" /></>),
  late: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  today: svg(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>),
  mine: svg(<><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 12 0v1M19 8v6M16 11h6" /></>),
  solved: svg(<><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>),
  reply: svg(<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />),
};
