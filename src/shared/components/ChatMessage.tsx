import type { ReactNode } from "react";
import type { MessageFrom } from "../types";
import s from "./ChatMessage.module.css";

/**
 * Wraps a conversation. role="log" makes screen readers read new messages
 * (e.g. a team reply arriving) without moving focus.
 */
export function ChatLog({ label = "Conversation", children }: { label?: string; children: ReactNode }) {
  return (
    <div className={s.log} role="log" aria-live="polite" aria-label={label}>
      {children}
    </div>
  );
}

export interface ChatMessageProps {
  from: MessageFrom;
  /**
   * Label above the bubble. Defaults: bot "Assistant", customer "You".
   * Team: TO CONFIRM whether a person is shown and how (proposed: first name + brand).
   */
  sender?: string;
  /** ISO date; shown as a short time under the bubble. */
  sentAt?: string;
  children: ReactNode;
  /** Shown under the bubble, e.g. suggested ArticleCards or "Did this solve it?" buttons. */
  extra?: ReactNode;
}

const defaultSender: Record<MessageFrom, string> = { bot: "Assistant", customer: "You", team: "Support team" };

/** WF/Chat message. From: bot, customer, team. */
export function ChatMessage({ from, sender, sentAt, children, extra }: ChatMessageProps) {
  return (
    <div className={[s.message, s[from]].join(" ")}>
      <span className={s.sender}>{sender ?? defaultSender[from]}</span>
      <div className={s.bubble}>{children}</div>
      {extra && <div className={s.extra}>{extra}</div>}
      {sentAt && (
        <time className={s.time} dateTime={sentAt}>
          {new Date(sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </time>
      )}
    </div>
  );
}
