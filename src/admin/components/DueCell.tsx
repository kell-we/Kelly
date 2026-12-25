import { redLate, replyDueCell, type InboxRow } from "../lib/requests";
import { VeryLateBadge } from "./VeryLateBadge";
import s from "./DueCell.module.css";

/**
 * The one Reply due cell for every table (Inbox, Escalated, Overview "Needs attention", Appeals' Decide by):
 * always one line, so every row is the same height. Very late (over 1 working day): the solid red badge
 * "Very late · 13 days". Late: bold red "Late · 5h". Otherwise grey "Due in 23m", "Replied 11:35 AM", "Paused".
 * The full text ("Late by 13 working days (due …)") is the tooltip.
 */
export function DueCell({ row, now, text, full, late, className }: {
  row?: InboxRow; now?: Date; className?: string;
  /** Appeals pass their own text (Decide by date / "Late · 2 days"). */
  text?: string; full?: string; late?: boolean;
}) {
  const cell = row ? replyDueCell(row, now) : { text: text ?? "—", full };
  const isLate = row ? redLate(row) && !row.repliedAt : Boolean(late);
  const veryLate = Boolean(row?.veryLate) && isLate;
  return (
    <td className={`${s.due} ${className ?? ""}`} title={cell.full}>
      {veryLate ? (
        <VeryLateBadge show detail={cell.text.replace(/^Late · /, "")} />
      ) : isLate ? (
        <strong className={s.late}>{cell.text}</strong>
      ) : cell.text}
      {cell.full && <span className="sr-only"> ({cell.full})</span>}
    </td>
  );
}
