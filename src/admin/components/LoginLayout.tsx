import type { ReactNode } from "react";
import { WelcomeAnimation } from "./WelcomeAnimation";
import type { WelcomePhase } from "../lib/welcome";
import "../theme.css";
import s from "../pages/Login.module.css";

/**
 * The sign-in page's frame: one white card on a light grey page.
 * Left: a colour panel drawn from --color-main, with `panelArt`: an illustration as SVG text (our own file in assets/),
 * drawn inline and decorative (aria-hidden), centred in the top 70%, so the caption at the bottom stays clear. Inline, so
 * its gentle float animation runs and reduced motion stops it. Below 900px the panel hides and only the form shows.
 * Right: `sideMark`, a small neutral mark at the top, on the same left edge as the form; the form block (400px wide)
 * is centred vertically in the space below it.
 * `welcome`: after a real sign-in (timings: lib/welcome) the card fades out, then their company's logo (lib/brand), the WelcomeAnimation
 * (dots orbit, become a typing bubble), "Welcome back, <name>" and "Getting your requests ready…" show while the
 * Overview loads; then it fades out. Screen readers hear "Signed in" from lib/welcome instead (no double reading).
 */
export function LoginLayout({ panelTitle, panelLine, panelArt, sideMark, welcome, children }: {
  panelTitle: string; panelLine: string; panelArt: string; sideMark: ReactNode;
  welcome?: { phase: WelcomePhase; name: string; logo: ReactNode; still?: boolean };
  children: ReactNode;
}) {
  const phase = welcome?.phase ?? "idle";
  if (welcome && (phase === "welcome" || phase === "welcomeOut")) {
    return (
      <div className="admin-theme">
        <main className={s.page}>
          {/* Logo first, then the animation (orbit → bubble → typing), then the two lines. Timings: lib/welcome. */}
          <div className={`${s.welcome} ${phase === "welcomeOut" ? s.welcomeOut : ""}`} aria-hidden="true">
            <div className={s.welcomeLogo}>{welcome.logo}</div>
            <WelcomeAnimation still={welcome.still} className={s.welcomeArt} bubbleClassName={welcome.still ? undefined : s.welcomeBubble} />
            <p className={s.welcomeText}>Welcome back, {welcome.name}</p>
            <p className={s.welcomeLine}>Getting your requests ready…</p>
          </div>
        </main>
      </div>
    );
  }
  const leaving = phase === "cardOut";
  return (
    <div className="admin-theme">
      <main className={s.page}>
        {/* Fading out after sign-in: can't be clicked (inert) while it goes. */}
        <div className={`${s.card} ${leaving ? s.cardOut : ""}`} inert={leaving || undefined}>
          <section className={s.panel} aria-label="About the Support Center">
            {/* One faint circle for depth, then the illustration. Decoration only. */}
            <span className={`${s.circle} ${s.circleA} ${s.circleFaint}`} aria-hidden="true" />
            <span className={s.panelArt} aria-hidden="true" dangerouslySetInnerHTML={{ __html: panelArt }} />
            <div className={s.panelText}>
              <p className={s.panelTitle}>{panelTitle}</p>
              <p className={s.panelLine}>{panelLine}</p>
            </div>
          </section>
          <div className={`${s.side} ${s.sideWithMark}`}>
            <div className={s.sideMark}>{sideMark}</div>
            <div className={s.content}>{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
