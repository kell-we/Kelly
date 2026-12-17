import s from "./NotUsedTag.module.css";

/** The words, also used by the Urgency rules board (grey text + small orange dot there). */
export const NOT_USED_TEXT = "Not used this week";

/**
 * The one tag for something the chatbot hasn't used in the last 7 days: Chatbot knowledge answers and urgency rules.
 * Small grey pill, orange text (Answers). The Urgency rules board shows the same words as grey text with an orange dot.
 */
export function NotUsedTag() {
  return <span className={s.tag}>{NOT_USED_TEXT}</span>;
}
