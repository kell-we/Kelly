import { statusLabel, type RequestStatus } from "../lib/requests";
import { useRef } from "react";
import s from "./StatusPill.module.css";

/**
 * Request status pill (admin style guide colours, fully round). Used by the Inbox and Request detail.
 * `note`: a small line under the pill, e.g. "Account stays blocked" under Solved for a decided appeal.
 */
export function StatusPill({ status, note }: { status: RequestStatus; note?: string | null }) {
  // A changed status (Open → In progress, → Solved…) fades in; the first paint doesn't.
  const first = useRef(status);
  const changed = first.current !== status;
  const pill = <span key={status} className={`${s.pill} ${s[status]}${changed ? " motion-fade" : ""}`}>{statusLabel[status]}</span>;
  if (!note) return pill;
  return (
    <span className={s.withNote}>
      {pill}
      <span className={s.note}>{note}</span>
    </span>
  );
}
