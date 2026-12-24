import { statusLabel, type RequestStatus } from "../lib/requests";
import { useRef } from "react";
import s from "./StatusPill.module.css";

/** Short labels for tables and lists, so a pill always stays on one line. The full label shows on hover. */
const shortLabel: Partial<Record<RequestStatus, string>> = { waiting: "Waiting" };

/**
 * Request status pill (admin style guide colours, fully round). Never wraps.
 * Tables and lists show the short label ("Waiting", full text on hover); `full` (Request detail) shows the whole label.
 * `note`: a small line under the pill, e.g. "Account stays blocked" under Solved for a decided appeal.
 */
export function StatusPill({ status, note, full = false }: { status: RequestStatus; note?: string | null; full?: boolean }) {
  // A changed status (Open → In progress, → Solved…) fades in; the first paint doesn't.
  const first = useRef(status);
  const changed = first.current !== status;
  const label = statusLabel[status];
  const short = full ? undefined : shortLabel[status];
  const pill = (
    <span key={status} className={`${s.pill} ${s[status]}${changed ? " motion-fade" : ""}`} title={short ? label : undefined}>
      {short ? <><span aria-hidden="true">{short}</span><span className="sr-only">{label}</span></> : label}
    </span>
  );
  if (!note) return pill;
  return (
    <span className={s.withNote}>
      {pill}
      <span className={s.note}>{note}</span>
    </span>
  );
}
