import type { InboxRow } from "../lib/requests";
import { me } from "../lib/me";
import s from "./OwnerName.module.css";

/**
 * The owner as every list shows it: "Mai" or "Mai (you)".
 * Auto-assign is the normal case, so it gets no tag. The small tag only shows when a person (the team leader)
 * reassigned the request, and says so: "Reassigned" (Bel, 14 Dec). Request detail shows who and why.
 */
export function OwnerName({ row }: { row: Pick<InboxRow, "ownerId" | "ownerLabel" | "assignedBy"> }) {
  const name = row.ownerId === me.agentId ? `${row.ownerLabel} (you)` : row.ownerLabel;
  return (
    <span className={s.owner}>
      <span className={s.name} title={name}>{name}</span>
      {row.assignedBy === "team leader" && <span className={s.auto} title="The team leader reassigned this request. Open it to see why.">Reassigned</span>}
    </span>
  );
}
