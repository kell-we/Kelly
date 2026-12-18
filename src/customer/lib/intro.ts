import { appPath } from "./basePath";
import { useEffect, useState } from "react";

/**
 * Intro animation: plays once, when someone first opens the website (a full page load), never again while they
 * click around (going back to Help home, opening the chat…). Reduced motion: never plays.
 *
 * Smoothness: the animation must not start while the page is still busy (fonts arriving, React mounting, data
 * loading); frames dropped then make it stutter. So parts start hidden ("wait") and all start together once the
 * fonts are ready and the browser has painted twice ("play"), or after 900ms at the latest.
 */
let played = false;
// The visit started on Help home: /help, or the bare site address (/), which redirects there. (Checking only
// /help skipped the hero intro for anyone typing the site's address; it only showed after a refresh.)
const landedOnHome = /^\/(help\/?)?$/.test(appPath());

let ready: Promise<void> | null = null;
function whenReady(): Promise<void> {
  if (!ready) {
    const fonts = document.fonts?.ready ?? Promise.resolve();
    const settled = fonts.then(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    ready = Promise.race([settled, new Promise<void>((r) => setTimeout(r, 900))]);
  }
  return ready;
}

export type IntroPhase = "none" | "wait" | "play";

/** The intro phase for one part of the page. `onHome`: only when the visit started on Help home. */
export function useIntro(onHome = false): IntroPhase {
  const [phase, setPhase] = useState<IntroPhase>(() => {
    if (played || matchMedia("(prefers-reduced-motion: reduce)").matches) return "none";
    if (onHome && !landedOnHome) return "none";
    return "wait";
  });
  useEffect(() => {
    played = true;
    if (phase !== "wait") return;
    let alive = true;
    let done = 0;
    whenReady().then(() => {
      if (!alive) return;
      setPhase("play");
      // Then off for good. Staying on "play" made the intro replay whenever parts were shown again (closing the
      // chat brought back the headline, box and FAQ rising in one by one: the "jerk", user 2026-12-16).
      // Longest intro part: 380ms delay + 1000ms.
      done = window.setTimeout(() => { if (alive) setPhase("none"); }, 1600);
    });
    return () => { alive = false; clearTimeout(done); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- runs once on mount
  return phase;
}
