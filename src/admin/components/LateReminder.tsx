import { isPartner } from "../lib/me";
import type { InboxRow } from "../lib/requests";
import s from "./LateReminder.module.css";

/**
 * Partners only: a red line above the list, or on the request page (`one`), while something they handle is late.
 * Automatic escalation is off by default (Settings), so a late request stays with the partner until someone acts.
 */
export function LateReminder({ rows, appeals = false, one = false, slim = false }: {
  rows: InboxRow[]; appeals?: boolean; one?: boolean; /** Inbox: one slim line between the cards and the tabs. Shorter words on a phone. */ slim?: boolean;
}) {
  // No owner = Ecomdy has it now.
  const n = rows.filter((r) => r.overdue && !r.done && r.ownerId !== null).length;
  if (!isPartner() || n === 0) return null;
  const what = appeals ? "appeal" : "request";
  const late = one ? `This ${what} is late.` : `${n} ${what}${n === 1 ? " is" : "s are"} late.`;
  const them = one || n === 1 ? "it" : "them";
  return (
    <p className={slim ? `${s.late} ${s.slim}` : s.late} role="note">
      <strong>{late}</strong>{" "}
      {appeals ? `Unblock or keep the block now.` : <>Reply now<span className={slim ? s.more : undefined}>, or escalate {them} to Ecomdy if you can't solve {them}</span>.</>}
    </p>
  );
}
