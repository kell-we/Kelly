import { useState, type FocusEvent, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Cut } from "./Cut";
import s from "../pages/Inbox.module.css";

/**
 * Cells shared by the request lists (Inbox, Appeals), so both look the same.
 */

/** Title (link) + a small grey line under it (#id, …). No letter tile. Inbox: the chatbot dot before the title. */
export function RequestCell({ to, from, title, meta, dot, note }: {
  to: string; from: string; title: string; meta: ReactNode;
  /** Inbox only: the chatbot dot before the title (KnowledgeDot: filled = can answer, empty = can't). */
  dot?: ReactNode;
  /** One more grey line, cut with "…" (Inbox: the "Escalated" label and note). */
  note?: ReactNode;
}) {
  return (
    <td className={s.requestCell}>
      <span className={s.requestText}>
        {dot ? (
          <span className={s.titleLine}>{dot}<Link to={to} state={{ from }} className={s.requestTitle} data-cut>{title}</Link></span>
        ) : (
          <Link to={to} state={{ from }} className={s.requestTitle} data-cut>{title}</Link>
        )}
        <span className={s.meta}>{meta}</span>
        {note && <Cut className={s.rowNote}>{note}</Cut>}
      </span>
    </td>
  );
}

/** Email, then a small check when it's verified, or the "⚠ not found" tag. Email is optional: "No email" when none was given. */
export function EmailCell({ email, verified }: { email: string; verified: boolean }) {
  if (!email.trim()) return <td><span className={s.tagNone}>No email</span></td>;
  return (
    <td>
      <span className={s.emailLine}>
        <span className={s.email} data-cut>{email}</span>
        {verified && (
          <span className={s.verified}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m5 12 5 5 9-10" />
            </svg>
            <span className="sr-only">Email verified</span>
          </span>
        )}
      </span>
      {!verified && <span className={s.tagMissing}><span aria-hidden="true">⚠ </span>not found</span>}
    </td>
  );
}

/** A small lock, before a grey note. */
export function LockIcon() {
  return (
    <svg className={s.lockIcon} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

// ---------- Chatbot dot (Inbox) ----------
export const KNOWLEDGE_YES = "Chatbot can answer this";
export const KNOWLEDGE_NO = "Chatbot can't answer this";

/**
 * Small dot before a request title (lib/requestInfo chatbotCanAnswer): filled green = the chatbot can answer,
 * empty grey circle = it can't. Not colour alone: filled vs empty, plus an aria-label.
 * Tooltip on hover and keyboard focus. It's drawn on top of the page (fixed, in <body>), so the title cell,
 * which cuts off anything that sticks out, can't hide it. `focusable`: a Tab stop (Table view; the Split list
 * moves focus by row instead).
 */
export function KnowledgeDot({ yes, focusable = false }: { yes: boolean; focusable?: boolean }) {
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const text = yes ? KNOWLEDGE_YES : KNOWLEDGE_NO;
  const show = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ x: r.left + r.width / 2, y: r.top });
  };
  const hide = () => setTip(null);
  return (
    <>
      <span role="img" aria-label={text} tabIndex={focusable ? 0 : undefined}
        className={`${s.kDot} ${yes ? s.kYes : s.kNo}`}
        onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} />
      {tip && createPortal(
        <span className={s.kTip} role="tooltip" style={{ left: tip.x, top: tip.y }}>{text}</span>,
        document.body,
      )}
    </>
  );
}

/** Small legend under the Inbox list: what the filled and empty dots mean. */
export function KnowledgeLegend() {
  return (
    <p className={s.kLegend}>
      <span className={s.kLegendItem}><span className={`${s.kDot} ${s.kYes}`} aria-hidden="true" />Chatbot can answer</span>
      <span className={s.kLegendItem}><span className={`${s.kDot} ${s.kNo}`} aria-hidden="true" />Chatbot can't answer</span>
    </p>
  );
}
