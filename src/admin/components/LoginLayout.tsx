import type { ReactNode } from "react";
import "../theme.css";
import s from "../pages/Login.module.css";

/**
 * Both login doors (A1 partner, A0 Ecomdy staff): one white card on a light grey page.
 * Left: a colour panel made in CSS only (no image files). It's drawn from --color-main, so each door's main
 * colour (a partner's own, or Ecomdy's) colours it automatically. Right: the door's own form, centred.
 * Below 900px the panel hides and only the form shows.
 * `panelImage` (Ecomdy door only): a picture fills the panel instead of the colour + circles. It ends just above the
 * text and fades into the panel's dark colour, so the picture's bright parts never sit behind the white text
 * (with the picture behind the text, its glass icons left only 2.7:1). The partner door never passes one: white label.
 */
export function LoginLayout({ panelTitle, panelLine, panelImage, children }: {
  panelTitle: string; panelLine: string; panelImage?: string; children: ReactNode;
}) {
  return (
    <div className="admin-theme">
      <main className={s.page}>
        <div className={s.card}>
          <section className={`${s.panel} ${panelImage ? s.panelWithImage : ""}`} aria-label="About the Support Center">
            {panelImage ? (
              <>
                {/* Decorative: alt="". */}
                <span className={s.panelPicture}><img className={s.panelImage} src={panelImage} alt="" /></span>
                <span className={s.panelFade} aria-hidden="true" />
              </>
            ) : (
              <>
                {/* Soft circles for depth: decoration only. */}
                <span className={`${s.circle} ${s.circleA}`} aria-hidden="true" />
                <span className={`${s.circle} ${s.circleB}`} aria-hidden="true" />
                <span className={`${s.circle} ${s.circleC}`} aria-hidden="true" />
              </>
            )}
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
