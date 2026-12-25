import s from "./VeryLateBadge.module.css";

/**
 * "Very late": more than 1 working day past the reply / decide-by time (lib/requests VERY_LATE_HOURS).
 * Solid red with white text, the strongest red in the admin, so it stands out from the plain red "Late by".
 * Not colour alone: the words say it. Rows that have it also sort to the top of every list.
 */
export function VeryLateBadge({ show, detail }: { show: boolean; detail?: string }) {
  if (!show) return null;
  // detail: the table cells' one-line form, "Very late · 13 days".
  return <span className={s.badge}>Very late{detail && ` · ${detail}`}</span>;
}
