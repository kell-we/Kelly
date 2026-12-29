import type { Conversation } from "@shared/types";
import { isPartner } from "../lib/me";
import { NO_PARTNER_NOTE, escalationNote, isAutoEscalated, isEscalated, isSentBack } from "../lib/requests";
import s from "./Escalation.module.css";

/** An appeal that moved to Ecomdy, as the partner sees it (read only). */
const HANDLED_BY_ECOMDY = "Handled by Ecomdy";

/** "All requests", which a partner opens from the Overview: an open request or appeal that is with Ecomdy now, so they can only read it. */
export const WithEcomdyTag = () => <span className={s.tag}>With Ecomdy</span>;

/** Small label in the lists: "Escalated", or "No active partner account" on an appeal (Ecomdy), "Handled by Ecomdy" on the same appeal (partner), or "Sent back" (partner). */
export function EscalationTag({ c }: { c: Conversation }) {
  const text = isEscalated(c) && isPartner() && c.appealId ? HANDLED_BY_ECOMDY
    : isEscalated(c) && !isPartner() ? (c.appealId ? NO_PARTNER_NOTE : "Escalated") : isSentBack(c) ? "Sent back" : null;
  return text && <span className={c.appealId ? `${s.tag} ${s.appealTag}` : s.tag} title={escalationNote(c)}>{text}</span>;
}

/** The note that came with it, in a box: who sent it over, and why. Nothing on a request that never changed teams. */
export function EscalationNote({ c, from }: { c: Conversation; /** Who escalated it: "Hoa · Brightway Ads". */ from?: string }) {
  if (!isEscalated(c) && !isSentBack(c)) return null;
  const title = isSentBack(c) ? "Sent back by Ecomdy"
    : c.appealId ? (isPartner() ? HANDLED_BY_ECOMDY : NO_PARTNER_NOTE)
    : isPartner() || isAutoEscalated(c) ? "Escalated to Ecomdy"
    : `Escalated${from ? ` by ${from}` : ""}`;
  return (
    <section className={s.box} aria-label={title}>
      <p className={s.title}>{title}</p>
      <p className={s.text}>{c.appealId && isPartner() ? "Your company had no active account, so this appeal went to Ecomdy. You can read it, but not change it."
        : c.appealId ? "The partner placed this block, but nobody there can decide. Ecomdy decides this appeal." : escalationNote(c)}</p>
    </section>
  );
}
