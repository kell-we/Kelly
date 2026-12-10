import { useEffect, useRef, type RefObject } from "react";

/**
 * Scroll-linked motion (the "product page" style): instead of playing on a timer once something is in view,
 * an element's animation follows the scroll position, forwards when scrolling down and backwards when
 * scrolling up. Each element gets a progress number from 0 to 1, written to a CSS variable (default `--p`);
 * the CSS decides what that progress does. The number eases towards where the scroll is, so motion stays
 * smooth with a mouse wheel too. One shared loop serves every element and only runs while something moves.
 * Reduced motion: progress is fixed at `still` (default 1: everything shown, nothing moves).
 */
type Entry = {
  el: HTMLElement;
  measure: (el: HTMLElement) => number;
  cur: number;
  varName: string;
  onChange?: (p: number) => void;
};

const entries = new Set<Entry>();
let frame = 0;
const EASE = 0.28; // share of the remaining distance covered each frame

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function write(e: Entry, p: number) {
  e.cur = p;
  e.el.style.setProperty(e.varName, p.toFixed(4));
  e.onChange?.(p);
}

function tick() {
  frame = 0;
  let moving = false;
  // Measure everything first, then write: alternating the two would make the browser redo the page layout once
  // per element, every frame (layout thrashing), which makes scrolling stutter.
  const targets = [...entries].map((e) => [e, e.measure(e.el)] as const);
  for (const [e, target] of targets) {
    const next = Math.abs(target - e.cur) < 0.001 ? target : e.cur + (target - e.cur) * EASE;
    if (next !== e.cur) write(e, next);
    if (next !== target) moving = true;
  }
  if (moving) frame = requestAnimationFrame(tick);
}

function kick() {
  if (!frame) frame = requestAnimationFrame(tick);
}

function listen(on: boolean) {
  const fn = on ? addEventListener : removeEventListener;
  fn("scroll", kick, { passive: true } as AddEventListenerOptions);
  fn("resize", kick);
}

export function useScrollProgress(
  ref: RefObject<HTMLElement | null>,
  measure: (el: HTMLElement) => number,
  { varName = "--p", onChange, enabled = true, still = 1 }:
    { varName?: string; onChange?: (p: number) => void; enabled?: boolean; still?: number } = {},
) {
  // Latest callbacks without re-subscribing on every render.
  const fns = useRef({ measure, onChange });
  fns.current = { measure, onChange };

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty(varName, String(still));
      fns.current.onChange?.(still);
      return;
    }
    const entry: Entry = {
      el, varName, cur: -1,
      measure: (x) => fns.current.measure(x),
      onChange: (p) => fns.current.onChange?.(p),
    };
    write(entry, entry.measure(el)); // start where the page is (no animation on load)
    if (entries.size === 0) listen(true);
    entries.add(entry);
    return () => {
      entries.delete(entry);
      if (entries.size === 0) { listen(false); cancelAnimationFrame(frame); frame = 0; }
      el.style.removeProperty(varName);
    };
  }, [ref, varName, enabled, still]);
}

/** Progress as an element enters from the bottom of the screen: 0 when its top is at the bottom edge,
 *  1 when its top has risen to `end` (share of the screen height from the top). */
export const entering = (end = 0.5) => (el: HTMLElement) => {
  const vh = innerHeight;
  return clamp01((vh - el.getBoundingClientRect().top) / (vh * (1 - end)));
};
