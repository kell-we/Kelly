import { urgencyLabel, type Urgency } from "../lib/urgencyRules";
import s from "./UrgencyPill.module.css";

/**
 * Urgency pill: Urgent (red), Normal (blue), Low (grey). Smaller than the status pill, so the two never look alike.
 * The word is always shown, so it never relies on colour alone.
 *
 * `dot`: the Urgency rules board's style instead of a pill: a coloured dot + the word (Inbox and Overview
 * "Needs attention" use it in their first column).
 */
export function UrgencyPill({ urgency, small = false, dot = false, body = false }: { urgency: Urgency; small?: boolean; dot?: boolean; body?: boolean }) {
  if (dot) {
    return (
      // `body`: 14px, for the request header's details row (tables use 12px).
      <span className={`${s.dotLabel} ${s[`word_${urgency}`]}${body ? ` ${s.body}` : ""}`}>
        <span className={`${s.dot} ${s[`dot_${urgency}`]}`} aria-hidden="true" />
        <span className="sr-only">Urgency: </span>{urgencyLabel[urgency]}
      </span>
    );
  }
  return (
    <span className={`${s.pill} ${s[urgency]}${small ? ` ${s.small}` : ""}`}>
      <span className="sr-only">Urgency: </span>{urgencyLabel[urgency]}
    </span>
  );
}
