import { statusLabel, type RequestStatus } from "../lib/requests";
import s from "./StatusPill.module.css";

/**
 * Request status pill (admin style guide colours, fully round). Used by the Inbox and Request detail.
 * `note`: a small line under the pill, e.g. "Account stays blocked" under Solved for a decided appeal.
 */
export function StatusPill({ status, note }: { status: RequestStatus; note?: string | null }) {
  const pill = <span className={`${s.pill} ${s[status]}`}>{statusLabel[status]}</span>;
  if (!note) return pill;
  return (
    <span className={s.withNote}>
      {pill}
      <span className={s.note}>{note}</span>
    </span>
  );
}
