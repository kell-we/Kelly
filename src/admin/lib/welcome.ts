/**
 * Soft welcome after a real sign-in (both doors). Timeline, under 1.5s in all:
 *   card fades out 200ms → "Welcome back, <name>" fades in 150ms → stays 600ms → fades out 150ms
 *   → the Overview fades in 250ms (Shell). 200 + 150 + 600 + 150 + 250 = 1350ms.
 * Reduced motion: no fades, straight to the Overview.
 * Screen readers hear "Signed in" once (a live region that outlives the login page).
 * Only a real sign-in starts it: the Overview fade is a one-time flag, not something in the address or history,
 * so moving between pages or refreshing never replays it.
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { prefersReducedMotion } from "./motion";

export const WELCOME_TIMING = { cardOut: 200, fadeIn: 150, hold: 600, fadeOut: 150, overviewIn: 250 } as const;

/** idle → cardOut (card fading) → welcome (fading in, then staying) → welcomeOut (fading) → navigate. */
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

  function play(to: string) {
    announce("Signed in");
    if (prefersReducedMotion()) { navigate(to, { replace: true }); return; }
    const { cardOut, fadeIn, hold, fadeOut } = WELCOME_TIMING;
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    setPhase("cardOut");
    at(cardOut, () => setPhase("welcome"));
    at(cardOut + fadeIn + hold, () => setPhase("welcomeOut"));
    at(cardOut + fadeIn + hold + fadeOut, () => { justSignedIn = true; navigate(to, { replace: true }); });
  }

  return { phase, play };
}
