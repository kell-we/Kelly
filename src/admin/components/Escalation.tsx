import type { Conversation } from "@shared/types";
import { isPartner } from "../lib/me";
import { escalationNote, isAutoEscalated, isEscalated, isSentBack } from "../lib/requests";
import s from "./Escalation.module.css";

/** Small label in the lists: "Escalated" (Ecomdy; a partner sees it as the status) or "Sent back" (partner). */
export function EscalationTag({ c }: { c: Conversation }) {
  const text = isEscalated(c) && !isPartner() ? "Escalated" : isSentBack(c) ? "Sent back" : null;
  return text && <span className={s.tag} title={escalationNote(c)}>{text}</span>;
}

/** The note that came with it, in a box: who sent it over, and why. Nothing on a request that never changed teams. */
export function EscalationNote({ c, from }: { c: Conversation; /** Who escalated it: "Hoa · Brightway Ads". */ from?: string }) {
  if (!isEscalated(c) && !isSentBack(c)) return null;
  const title = isSentBack(c) ? "Sent back by Ecomdy"
    : isPartner() || isAutoEscalated(c) ? "Escalated to Ecomdy"
    : `Escalated${from ? ` by ${from}` : ""}`;
  return (
    <section className={s.box} aria-label={title}>
      <p className={s.title}>{title}</p>
      <p className={s.text}>{escalationNote(c)}</p>
    </section>
  );
}
