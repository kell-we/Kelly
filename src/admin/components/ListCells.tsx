import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import s from "../pages/Inbox.module.css";

/**
 * Cells shared by the request lists (Inbox, Escalated, Appeals), so all three look the same.
 */

/** Product letter tile + title (link) + a small grey line under it (#id, …). */
export function RequestCell({ to, from, title, product, meta }: {
  to: string; from: string; title: string; product: string; meta: ReactNode;
}) {
  // "—" (a product we don't show) or "Website": use the first letter or digit we find, else the title's.
  const letter = (product.match(/[\p{L}\p{N}]/u) ?? title.match(/[\p{L}\p{N}]/u) ?? ["?"])[0].toUpperCase();
  return (
    <td className={s.requestCell}>
      <span className={s.requestInner}>
        <span className={s.productTile} aria-hidden="true">{letter}</span>
        <span className={s.requestText}>
          <Link to={to} state={{ from }} className={s.requestTitle} title={title}>{title}</Link>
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
