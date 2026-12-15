import s from "./NotUsedTag.module.css";

/**
 * The one tag for something the chatbot hasn't used in the last 7 days: Chatbot knowledge answers and urgency rules.
 * Small grey pill, orange text.
 */
export function NotUsedTag() {
  return <span className={s.tag}>Not used this week</span>;
}
