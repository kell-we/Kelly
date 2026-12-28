/**
 * The steps after a press on Solve, Send reply, Send & solve and Add to chatbot (looks: components/EdgeLight + WorkButton;
 * the tick on a list row uses the same times, lib/solving).
 *
 *   busy   the save starts on the click; a light runs around the button's edge for at least one lap
 *   done   green, a white tick and "Sent" / "Solved"
 *
 * Only then may the page change, so whoever saves waits for `saved()` before showing the result. (A sent reply shows in the
 * chat at once: that doesn't touch the button.)
 */
import { useRef, useState } from "react";
import { prefersReducedMotion } from "./motion";

export type WorkPhase = "busy" | "done";
export const WORK_MS = { lap: 800, done: 600 } as const;
export const wait = (ms: number) => new Promise<void>((r) => { window.setTimeout(r, ms); });

/** Waits `ms` from when the step just set is really on screen (a slow page paints a little later). */
async function onScreen(ms: number): Promise<void> {
  await Promise.race([wait(200), new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); })]); // a hidden tab has no frames
  await wait(ms);
}
/** One full lap of the light. Reduced motion: no light, so no wait. */
export const lap = () => (prefersReducedMotion() ? Promise.resolve() : onScreen(WORK_MS.lap));
/** The green moment. */
export const greenMoment = () => onScreen(WORK_MS.done);

export function useWork() {
  const [phase, setPhase] = useState<WorkPhase | null>(null);
  const running = useRef(false); // blocks a second click, also before the next render
  /** `job` saves, awaits `saved()` (the rest of the lap, then the green moment) and shows the result. If it throws, the button is back at once. */
  async function run(job: (saved: () => Promise<void>) => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setPhase("busy");
    const oneLap = lap();
    let over = false; // the job ended early (Undo): no green any more
    try {
      await job(async () => { await oneLap; if (over) return; setPhase("done"); await greenMoment(); });
    } finally {
      over = true;
      running.current = false;
      setPhase(null);
    }
  }
  return { phase, run };
}
