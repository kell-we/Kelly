/**
 * Welcome after a real sign-in. Timeline (welcome = when the welcome screen appears, after the card's 200ms fade-out):
 *   welcome + 0       org logo fades in; 3 dots orbit (components/WelcomeAnimation)
 *   welcome + 1.3s    dots spiral into a row, the chat bubble pops open around them
 *   welcome + 1.75s   dots bounce like a typing indicator
 *   welcome + 1.85s   "Welcome back, <name>" fades in; + 2.05s "Getting your requests ready…" (in by 2.3s)
 *   then WELCOME_HOLD_MS (1.5s) with the dots still typing → fades out 150ms → the Overview fades in 250ms (Shell).
 *   With the 1.5s hold: 0.2 + 2.3 + 1.5 = 4.0s to the fade-out, the Overview starts at 4.15s.
 * play(to, ready): `ready` (the Overview data, loading from the start). The full hold always plays; if the data
 * isn't in by its end, the typing dots keep going for at most 1s more, then it goes on anyway.
 * Reduced motion: no card fade, no orbit or bounce: the bubble with 3 still dots + the text for
 * WELCOME_REDUCED_HOLD_MS (1.2s, plus the same wait for the data), then the Overview.
 * Screen readers hear "Signed in" once (a live region that outlives the login page).
 * Only a real sign-in starts it: the Overview fade is a one-time flag, not something in the address or history,
 * so moving between pages or refreshing never replays it.
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { prefersReducedMotion } from "./motion";

/**
 * How long "Welcome back, <name>" and the grey line stay on screen once both have faded in (ms), while the typing
 * dots keep bouncing. Change this one number to make the welcome longer or shorter.
 */
export const WELCOME_HOLD_MS = 1500;
/** Reduced motion: how long the still bubble + text show (ms). */
export const WELCOME_REDUCED_HOLD_MS = 1200;

/** Milliseconds. orbit/merge/textAt/lineAt count from when the welcome screen appears (after cardOut). */
const base = { cardOut: 200, orbit: 1300, merge: 450, textAt: 1850, lineAt: 2050, textFade: 250 } as const;
export const WELCOME_TIMING = {
  ...base,
  /** From the start: card out → animation → the grey line has faded in → the hold. */
  leaveAt: base.cardOut + base.lineAt + base.textFade + WELCOME_HOLD_MS,
  reducedHold: WELCOME_REDUCED_HOLD_MS, maxWait: 1000, fadeOut: 150, overviewIn: 250,
} as const;

/** idle → cardOut (card fading) → welcome (animation, waiting for data) → welcomeOut (fading) → navigate. */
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
  /** Reduced motion: the welcome shows still (no orbit, no bounce, no fades). */
  const [still, setStill] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  function play(to: string, ready?: Promise<unknown>) {
    announce("Signed in");
    const reduced = prefersReducedMotion();
    const { cardOut, leaveAt, reducedHold, maxWait, fadeOut } = WELCOME_TIMING;
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    let leaving = false;
    const leave = () => {
      if (leaving) return;
      leaving = true;
      if (reduced) { justSignedIn = true; navigate(to, { replace: true }); return; }
      setPhase("welcomeOut");
      at(fadeOut, () => { justSignedIn = true; navigate(to, { replace: true }); });
    };
    let dataReady = !ready;
    ready?.then(() => { dataReady = true; }, () => { dataReady = true; });
    // Time to go: now if the data is in, else as soon as it is (the dots keep typing), at most maxWait later.
    const goWhenReady = () => {
      if (dataReady) { leave(); return; }
      ready!.then(leave, leave);
      at(maxWait, leave);
    };
    if (reduced) {
      setStill(true);
      setPhase("welcome");
      at(reducedHold, goWhenReady);
      return;
    }
    setPhase("cardOut");
    at(cardOut, () => setPhase("welcome"));
    at(leaveAt, goWhenReady);
  }

  return { phase, still, play };
}
