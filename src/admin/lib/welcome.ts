/**
 * Soft welcome after a real sign-in. Timeline, about 1.55s when the data is ready in time:
 *   card fades out 200ms → org logo, initial circle, "Welcome back, <name>", "Getting your requests ready…" and
 *   the progress bar fade + scale in (250ms each, 60ms apart) → the bar fills (700ms) → fades out 150ms
 *   → the Overview fades in 250ms (Shell). 200 + 250 + 700 + 150 + 250 = 1550ms.
 * play(to, ready): `ready` (the Overview data, loading from the start) must settle before the fade-out; if it isn't
 * done when the bar is full, the bar stays full and it waits up to 1s more, then goes on anyway.
 * Reduced motion: no fades, straight to the Overview.
 * Screen readers hear "Signed in" once (a live region that outlives the login page).
 * Only a real sign-in starts it: the Overview fade is a one-time flag, not something in the address or history,
 * so moving between pages or refreshing never replays it.
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { prefersReducedMotion } from "./motion";

/**
 * cardOut: the sign-in card fades out. appear: each item (logo, circle, name, line, bar) fades in and scales 0.95 → 1,
 * `stagger` apart. hold: the progress bar fills (it starts once the items are in). maxWait: extra time allowed for the
 * Overview data when the bar is full. fadeOut, then the Overview fades in (overviewIn, Shell).
 */
export const WELCOME_TIMING = { cardOut: 200, appear: 250, stagger: 60, hold: 700, maxWait: 1000, fadeOut: 150, overviewIn: 250 } as const;

/** idle → cardOut (card fading) → welcome (items in, bar filling, waiting for data) → welcomeOut (fading) → navigate. */
export type WelcomePhase = "idle" | "cardOut" | "welcome" | "welcomeOut";

let justSignedIn = false;
/** Shell: should this first paint fade in? Read only; clear it with clearJustSignedIn() after the first paint. */
export const isJustSignedIn = () => justSignedIn;
export const clearJustSignedIn = () => { justSignedIn = false; };

/** One polite live region on <body>, kept across pages, so the message isn't lost when the login page goes. */
function announce(text: string) {
  if (typeof document === "undefined") return;
  let region = document.getElementById("admin-announcer");
  if (!region) {
    region = document.createElement("div");
    region.id = "admin-announcer";
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    // Visually hidden even outside .admin-theme.
    region.style.cssText = "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;";
    document.body.appendChild(region);
  }
  region.textContent = "";
  // Changed after a tick, so it's read as new text. Cleared later, so it isn't read again.
  window.setTimeout(() => { region!.textContent = text; }, 50);
  window.setTimeout(() => { if (region!.textContent === text) region!.textContent = ""; }, 3000);
}

/** For a login page: call play(path) once sign-in has succeeded. */
export function useSignInWelcome() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<WelcomePhase>("idle");
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  function play(to: string, ready?: Promise<unknown>) {
    announce("Signed in");
    if (prefersReducedMotion()) { navigate(to, { replace: true }); return; }
    const { cardOut, appear, hold, maxWait, fadeOut } = WELCOME_TIMING;
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    let leaving = false;
    const leave = () => {
      if (leaving) return;
      leaving = true;
      setPhase("welcomeOut");
      at(fadeOut, () => { justSignedIn = true; navigate(to, { replace: true }); });
    };
    let dataReady = !ready;
    ready?.then(() => { dataReady = true; }, () => { dataReady = true; });
    setPhase("cardOut");
    at(cardOut, () => setPhase("welcome"));
    // The bar is full: go now if the data is in, else as soon as it is (at most maxWait later).
    at(cardOut + appear + hold, () => {
      if (dataReady) { leave(); return; }
      ready!.then(leave, leave);
      at(maxWait, leave);
    });
  }

  return { phase, play };
}
