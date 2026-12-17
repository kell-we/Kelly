/**
 * Overview banner "welcome moment": plays once, only on the Overview that opens straight after a real sign-in
 * (lib/welcome isJustSignedIn: Shell clears it after that first paint, so page moves and refreshes never replay it).
 * Only the banner and its rating card; the rest of the page keeps its normal entrance.
 *
 * Timeline (ms from the Overview's first paint):
 *   200 → 1400   a soft white light sweeps once across the banner, left to right (BannerSweep, CSS)
 *   200 → 1400   the rating counts up from 0.0 to the real value (useCountUp)
 *   200 → 700    the star pops in with a small overshoot (popClass, CSS)
 *   200 → 600    a soft gold glow (#FAC775) fades in around the card (BannerGlow)
 *   2500 → 3000  the glow fades out; at 3000 everything is gone and the banner looks exactly as without it.
 * Reduced motion: no sweep, no count-up, no pop. Only the glow fades in (0 → 400) and out (2500 → 3000).
 * The glow is driven from JS (opacity on a ref), because theme.css cuts every CSS animation to ~0ms with reduced motion.
 * Nothing here changes a size: the sweep and glow are absolutely placed, pointer-events none; the pop is a transform.
 */
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../lib/motion";
import { isJustSignedIn } from "../lib/welcome";
import s from "./BannerWelcome.module.css";

export const BANNER_WELCOME = { start: 200, sweep: 1200, count: 1200, glowIn: 400, glowOutAt: 2500, glowOut: 500 } as const;
const END = BANNER_WELCOME.glowOutAt + BANNER_WELCOME.glowOut;

export type BannerWelcome = { on: boolean; reduced: boolean };
const OFF: BannerWelcome = { on: false, reduced: false };

/** Overview: call once. `on` for the ~3s of the moment, then false for good. */
export function useBannerWelcome(): BannerWelcome {
  // Read during the first render, before Shell's effect clears the flag.
  const [mode] = useState<"off" | "full" | "reduced">(() =>
    !isJustSignedIn() ? "off" : prefersReducedMotion() ? "reduced" : "full");
  const [on, setOn] = useState(mode !== "off");
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setOn(false), END);
    return () => window.clearTimeout(t);
  }, [on]);
  return on ? { on: true, reduced: mode === "reduced" } : OFF;
}

/** The light sweep: put it last inside the banner (it clips to the banner's rounded corners). */
export function BannerSweep({ welcome }: { welcome: BannerWelcome }) {
  if (!welcome.on || welcome.reduced) return null;
  return <span className={s.sweep} aria-hidden="true" />;
}

/** The gold glow: put it first inside the rating card's tilt wrapper, so it tilts with the card and sits behind it. */
export function BannerGlow({ welcome }: { welcome: BannerWelcome }) {
  const ref = useRef<HTMLSpanElement>(null);
  const { on, reduced } = welcome;
  useEffect(() => {
    if (!on) return;
    const { start, glowIn, glowOutAt, glowOut } = BANNER_WELCOME;
    const inAt = reduced ? 0 : start;
    const ease = (x: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = now - t0;
      const opacity = t < glowOutAt ? ease((t - inAt) / glowIn) : 1 - ease((t - glowOutAt) / glowOut);
      if (ref.current) ref.current.style.opacity = String(opacity);
      if (t < END) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [on, reduced]);
  if (!on) return null;
  return <span ref={ref} className={s.glow} aria-hidden="true" />;
}

/** The star's pop-in class while the moment plays (none with reduced motion). */
export const popClass = (welcome: BannerWelcome) => (welcome.on && !welcome.reduced ? s.pop : "");

/** The rating as shown: counts up from 0 to `value` during the moment, otherwise just `value`. */
export function useCountUp(value: number, welcome: BannerWelcome): number {
  const animate = welcome.on && !welcome.reduced;
  const [shown, setShown] = useState(() => (animate ? 0 : value));
  const [done, setDone] = useState(!animate);
  useEffect(() => {
    if (!animate || done) return;
    const { start, count } = BANNER_WELCOME;
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - t0 - start) / count));
      setShown(value * (1 - Math.pow(1 - x, 3))); // ease-out cubic
      if (x < 1) frame = requestAnimationFrame(tick);
      else setDone(true);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animate, done, value]);
  return animate && !done ? shown : value;
}
