import { statusLabel, type RequestStatus } from "../lib/requests";
import s from "./StatusPill.module.css";

/** Request status pill (admin style guide colours, fully round). Used by the Inbox and Request detail. */
export function StatusPill({ status }: { status: RequestStatus }) {
  return <span className={`${s.pill} ${s[status]}`}>{statusLabel[status]}</span>;
}
