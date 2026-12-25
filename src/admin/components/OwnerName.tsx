import type { InboxRow } from "../lib/requests";
import { ESCALATION_OWNER } from "../lib/requests";
import { me } from "../lib/me";
import { LockIcon } from "./ListCells";
import s from "./OwnerName.module.css";

/**
 * The owner as every list shows it: "Mai", "Mai (you)" or "🔒 Ecomdy team" (the other side handles it).
 * Auto-assign is the normal case, so it gets no tag. The small tag only shows when a person (the team leader)
 * reassigned the request, and says so: "Reassigned" (Bel, 14 Dec). Request detail shows who and why.
 */
export function OwnerName({ row }: { row: Pick<InboxRow, "ownerId" | "ownerLabel" | "assignedBy"> }) {
  if (row.ownerLabel === ESCALATION_OWNER) {
    return (
      <span className={`${s.owner} ${s.noWrap}`}>
        <span className={s.lock}><LockIcon /></span>
        <span className={s.name}>{ESCALATION_OWNER}</span>
        <span className="sr-only"> (handled by Ecomdy, view only)</span>
      </span>
    );
  }
  const name = row.ownerId === me.agentId ? `${row.ownerLabel} (you)` : row.ownerLabel;
  return (
    <span className={s.owner}>
      <span className={s.name} title={name}>{name}</span>
      {row.assignedBy === "team leader" && <span className={s.auto} title="The team leader reassigned this request. Open it to see why.">Reassigned</span>}
    </span>
  );
}
