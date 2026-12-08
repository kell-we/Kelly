import type { ReactNode } from "react";
import "../theme.css";
import s from "../pages/Login.module.css";

/**
 * Both login doors (A1 partner, A0 Ecomdy staff): one white card on a light grey page.
 * Left: a colour panel made in CSS only (no image files). It's drawn from --color-main, so each door's main
 * colour (a partner's own, or Ecomdy's) colours it automatically. Right: the door's own form, centred.
 * Below 900px the panel hides and only the form shows.
 */
export function LoginLayout({ panelTitle, panelLine, children }: { panelTitle: string; panelLine: string; children: ReactNode }) {
  return (
    <div className="admin-theme">
      <main className={s.page}>
        <div className={s.card}>
          <section className={s.panel} aria-label="About the Support Center">
            {/* Soft circles for depth: decoration only. */}
            <span className={`${s.circle} ${s.circleA}`} aria-hidden="true" />
            <span className={`${s.circle} ${s.circleB}`} aria-hidden="true" />
            <span className={`${s.circle} ${s.circleC}`} aria-hidden="true" />
            <div className={s.panelText}>
              <p className={s.panelTitle}>{panelTitle}</p>
              <p className={s.panelLine}>{panelLine}</p>
            </div>
          </section>
          <div className={s.side}>
            <div className={s.content}>{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
