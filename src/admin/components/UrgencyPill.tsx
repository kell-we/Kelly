import { urgencyLabel, type Urgency } from "../lib/urgencyRules";
import s from "./UrgencyPill.module.css";

/**
 * Urgency pill: Urgent (red), Normal (blue), Low (grey). Smaller than the status pill, so the two never look alike.
 * The word is always shown, so it never relies on colour alone.
 */
export function UrgencyPill({ urgency, small = false }: { urgency: Urgency; small?: boolean }) {
  return (
    <span className={`${s.pill} ${s[urgency]}${small ? ` ${s.small}` : ""}`}>
      <span className="sr-only">Urgency: </span>{urgencyLabel[urgency]}
    </span>
  );
}
