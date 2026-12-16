import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { InlineLogo } from "./InlineLogo";
import type { WelcomePhase } from "../lib/welcome";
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
 * `panelPhoto` (partner door, optional: the partner's own picture, never Ecomdy's): SVG text drawn inline (follows
 * --color-main), filling the whole rounded panel like object-fit: cover (the SVG's preserveAspectRatio "slice"),
 * with a dark gradient at the bottom so the white caption on it stays readable. It has alt text. Below 1100px this panel hides (the photo needs the room).
 * `panelArt` (the sign-in page): an illustration as SVG text, drawn inline and decorative (aria-hidden, like alt=""),
 * centred in the top 70% of the colour panel, so the caption at the bottom stays clear. Inline, so its gentle float
 * animation runs and reduced motion stops it. Only one faint circle stays behind it. Hidden with the panel below 900px.
 * `sideMark` (the sign-in page): a small neutral mark at the top of the right side, on the same left edge as the form;
 *   the form block is then 400px wide, left-aligned and centred vertically in the space below the mark.
 * `welcome` (after a real sign-in; lib/welcome): the card fades out, then on the same background: the person's org
 * logo (partner's, or Ecomdy's for Ecomdy staff only), a typing bubble (3 bouncing dots), "Welcome back, <name>"
 * and "Getting your requests ready…", while the Overview data loads; then it fades out. Screen readers hear "Signed in"
 * from lib/welcome instead, so this text is hidden from them (no double reading).
 * `back` (partner door, only when opened from the Ecomdy door with ?from=staff): a small "← Back" link, top left,
 * outside the card. Just "Back": no Ecomdy or Lark words, so the partner door stays white label.
 * Behind the card: a soft blurred glow (Login.module.css .page::after). Partner door: from --color-main, so it
 * follows the partner's colour. `ecomdyGlow` (Ecomdy door only): Ecomdy indigo + a lighter violet instead.
 */
export function LoginLayout({ panelTitle, panelLine, panelImage, panelPhoto, panelArt, sideMark, ecomdyGlow, welcome, back, children }: {
  panelTitle: string; panelLine: string; panelImage?: string; panelPhoto?: { svg: string; alt: string }; panelArt?: string; sideMark?: ReactNode; ecomdyGlow?: boolean;
  welcome?: { phase: WelcomePhase; name: string; logo: ReactNode };
  back?: { to: string };
  children: ReactNode;
}) {
  const phase = welcome?.phase ?? "idle";
  const pageClass = `${s.page} ${ecomdyGlow ? s.pageEcomdy : ""}`;
  if (welcome && (phase === "welcome" || phase === "welcomeOut")) {
    return (
      <div className="admin-theme">
        <main className={pageClass}>
          {/* Each item fades + scales in, 60ms after the one before (--i × stagger). */}
          <div className={`${s.welcome} ${phase === "welcomeOut" ? s.welcomeOut : ""}`} aria-hidden="true">
            <div className={`${s.welcomeItem} ${s.welcomeLogo}`} style={{ "--i": 0 } as CSSProperties}>{welcome.logo}</div>
            {/* Typing indicator: a chat bubble in the main colour, its 3 dots bouncing one after another. */}
            <span className={`${s.welcomeItem} ${s.typingBubble}`} style={{ "--i": 1 } as CSSProperties}>
              <span className={s.typingDot} /><span className={s.typingDot} /><span className={s.typingDot} />
            </span>
            <p className={`${s.welcomeItem} ${s.welcomeText}`} style={{ "--i": 2 } as CSSProperties}>Welcome back, {welcome.name}</p>
            <p className={`${s.welcomeItem} ${s.welcomeLine}`} style={{ "--i": 3 } as CSSProperties}>Getting your requests ready…</p>
          </div>
        </main>
      </div>
    );
  }
  const leaving = phase === "cardOut";
  return (
    <div className="admin-theme">
      <main className={pageClass}>
        {back && !leaving && (
          <Link to={back.to} className={s.back}><span aria-hidden="true">←</span> Back</Link>
        )}
        {/* Fading out after sign-in: can't be clicked (inert) while it goes. */}
        <div className={`${s.card} ${leaving ? s.cardOut : ""}`} inert={leaving || undefined}>
          <section className={`${s.panel} ${panelPhoto ? s.panelWithPhoto : panelImage ? s.panelWithImage : ""}`} aria-label="About the Support Center">
            {panelPhoto ? (
              <>
                <InlineLogo className={s.panelPhoto} svg={panelPhoto.svg} alt={panelPhoto.alt} />
                <span className={s.photoFade} aria-hidden="true" />
              </>
            ) : panelImage ? (
              <>
                {/* Decorative: alt="". */}
                <span className={s.panelPicture}><img className={s.panelImage} src={panelImage} alt="" /></span>
                <span className={s.panelFade} aria-hidden="true" />
              </>
            ) : panelArt ? (
              <>
                {/* One faint circle for depth, then the illustration. Decoration only. */}
                <span className={`${s.circle} ${s.circleA} ${s.circleFaint}`} aria-hidden="true" />
                <InlineLogo className={s.panelArt} svg={panelArt} />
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
          <div className={`${s.side} ${sideMark ? s.sideWithMark : ""}`}>
            {sideMark && <div className={s.sideMark}>{sideMark}</div>}
            <div className={s.content}>{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
