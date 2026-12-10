import type { Conversation } from "@shared/types";
import { whyEscalated, whyLabel } from "../lib/requests";
import s from "./WhyPill.module.css";

/** Ecomdy Escalated: "Auto: late" or "Partner escalated". Auto ones never name the partner admin. */
export function WhyPill({ c }: { c: Conversation }) {
  const why = whyEscalated(c);
  return <span className={[s.pill, s[why]].join(" ")}>{whyLabel[why]}</span>;
}

/** The same reason as small plain grey text (the Escalated list: every row is escalated, so no pill). */
export function WhyText({ c }: { c: Conversation }) {
  return <span className={s.text}>{whyLabel[whyEscalated(c)]}</span>;
}
