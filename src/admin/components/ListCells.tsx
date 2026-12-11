import { useState, type FocusEvent, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import s from "../pages/Inbox.module.css";

/**
 * Cells shared by the request lists (Inbox, Escalated, Appeals), so all three look the same.
 */

/** Product letter tile + title (link) + a small grey line under it (#id, …). */
export function RequestCell({ to, from, title, product, meta, dot }: {
  to: string; from: string; title: string; product: string; meta: ReactNode;
  /** Inbox only: the chatbot knowledge dot before the title (KnowledgeDot). */
  dot?: ReactNode;
}) {
  // "—" (a product we don't show) or "Website": use the first letter or digit we find, else the title's.
  const letter = (product.match(/[\p{L}\p{N}]/u) ?? title.match(/[\p{L}\p{N}]/u) ?? ["?"])[0].toUpperCase();
  return (
    <td className={s.requestCell}>
      <span className={s.requestInner}>
        <span className={s.productTile} aria-hidden="true">{letter}</span>
        <span className={s.requestText}>
          {dot ? (
            <span className={s.titleLine}>{dot}<Link to={to} state={{ from }} className={s.requestTitle} title={title}>{title}</Link></span>
          ) : (
            <Link to={to} state={{ from }} className={s.requestTitle} title={title}>{title}</Link>
          )}
          <span className={s.meta}>{meta}</span>
        </span>
      </span>
    </td>
  );
}

/** Email, then a small check when it's verified, or the "⚠ not found" tag. */
export function EmailCell({ email, verified }: { email: string; verified: boolean }) {
  return (
    <td>
      <span className={s.emailLine}>
        <span className={s.email} title={email}>{email}</span>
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

/** Ecomdy pages: the grey privacy line under the title (lock icon, plain text, optional link). */
export function LockIcon() {
  return (
    <svg className={s.lockIcon} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

// ---------- Chatbot knowledge dot (Inbox) ----------
export const KNOWLEDGE_YES = "Chatbot knowledge has an answer for this";
export const KNOWLEDGE_NO = "No answer yet";

/**
 * Small dot before a request title: green = the chatbot knowledge has an answer (lib/requestInfo chatbotCanAnswer),
 * grey hollow = no answer yet. Not colour alone: the shape differs too, and it has an aria-label.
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

/** The legend next to the Inbox filters: what the two dots mean. */
export function KnowledgeLegend() {
  return (
    <p className={s.kLegend}>
      <span className={`${s.kDot} ${s.kYes}`} aria-hidden="true" />Chatbot has an answer
      <span className={`${s.kDot} ${s.kNo}`} aria-hidden="true" />No answer yet
    </p>
  );
}
