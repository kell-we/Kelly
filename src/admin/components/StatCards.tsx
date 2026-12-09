import { statLabel, type StatId } from "../lib/stats";
import s from "./StatCards.module.css";

/**
 * Stat strip above a request list (Inbox, Escalated): one white strip, 4 text-only segments.
 * Segments with an `id` filter the list (a real button, aria-pressed when on); one without is plain info (Avg first reply).
 */
export interface StatCard {
  id?: StatId;
  label: string;
  value: string | number;
}

export function StatCards({ cards, active, onToggle }: { cards: StatCard[]; active: StatId | null; onToggle: (id: StatId) => void }) {
  return (
    <div className={s.strip} role="group" aria-label="Summary">
      {cards.map((c) => {
        const alert = c.id === "late" && Number(c.value) > 0;
        const body = (
          <>
            <span className={s.label}>
              {alert && <span className={s.dot} aria-hidden="true" />}
              {c.label}
            </span>
            <span className={[s.value, alert && s.valueAlert].filter(Boolean).join(" ")}>{c.value}</span>
          </>
        );
        return c.id ? (
          <button key={c.label} type="button" className={`${s.segment} ${s.clickable}`} aria-pressed={active === c.id} onClick={() => onToggle(c.id!)}>
            {body}
          </button>
        ) : (
          <div key={c.label} className={s.segment}>{body}</div>
        );
      })}
    </div>
  );
}

/** Same strip with grey bars for the numbers, so nothing jumps when the data arrives. */
export function StatCardsLoading({ labels }: { labels: string[] }) {
  return (
    <div className={s.strip} aria-hidden="true">
      {labels.map((label) => (
        <div key={label} className={s.segment}>
          <span className={s.label}>{label}</span>
          <span className={s.bar} />
        </div>
      ))}
    </div>
  );
}

/** "Showing: Late now ✕" above the list. */
export function StatChip({ id, onClear }: { id: StatId; onClear: () => void }) {
  return (
    <p className={s.chipRow}>
      <button type="button" className={s.chip} onClick={onClear} aria-label={`Showing: ${statLabel[id]}. Clear this filter`}>
        Showing: {statLabel[id]}<span className={s.x} aria-hidden="true">✕</span>
      </button>
    </p>
  );
}
