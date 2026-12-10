/**
 * Motion helpers for the admin (CSS does the moving; see "Motion" in ../theme.css).
 * Rule: motion never delays input. Leaving elements stay a moment only to fade, can't be clicked,
 * and vanish at once with reduced motion.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Keeps the last value on screen for `exitMs` after it goes away, so it can fade out.
 * `leaving` is true during that time. With reduced motion it goes at once.
 */
export function usePresent<T>(value: T | null | undefined | false, exitMs = 150): { item: T | null; leaving: boolean } {
  const [last, setLast] = useState<T | null>(value || null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (value) { setLast(value); setLeaving(false); return; }
    if (prefersReducedMotion()) { setLast(null); setLeaving(false); return; }
    setLeaving(true);
    const t = window.setTimeout(() => { setLast(null); setLeaving(false); }, exitMs);
    return () => window.clearTimeout(t);
  }, [value, exitMs]);
  // While showing, always the newest value (no lag on the first render).
  return value ? { item: value, leaving: false } : { item: last, leaving: leaving && last !== null };
}

/** A row id that just changed, for the 800ms "motion-flash". */
export function useFlash(): [string | null, (id: string) => void] {
  const [id, setId] = useState<string | null>(null);
  const timer = useRef(0);
  const flash = useCallback((next: string) => {
    window.clearTimeout(timer.current);
    setId(next);
    timer.current = window.setTimeout(() => setId(null), 800);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [id, flash];
}

/**
 * Sliding tab underline: put the returned ref on a tablist with className "motion-tabs".
 * Measures the active tab and moves one underline to it (transform only). `deps` = anything
 * that changes tab widths (e.g. counts arriving).
 */
export function useTabIndicator(active: string, ...deps: unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  const place = useCallback(() => {
    const list = ref.current;
    const tab = list?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!list || !tab) return;
    list.style.setProperty("--tab-x", `${tab.offsetLeft}px`);
    list.style.setProperty("--tab-y", `${tab.offsetTop + tab.offsetHeight - 3}px`);
    list.style.setProperty("--tab-w", `${tab.offsetWidth}`);
    if (!list.dataset.indicator) {
      list.dataset.indicator = "placed";
      // Slide only from the second position on (no slide in from the left on first paint).
      requestAnimationFrame(() => { if (ref.current) ref.current.dataset.indicator = "ready"; });
    }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(place, [active, place, ...deps]);
  useEffect(() => {
    const list = ref.current;
    if (!list) return;
    const ro = new ResizeObserver(place);
    ro.observe(list);
    return () => ro.disconnect();
  }, [place]);
  return ref;
}

/** Smooth scroll an element into view (instant with reduced motion). */
export function scrollIntoViewGently(el: Element | null) {
  el?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "nearest" });
}

/** True after the first render: use it to animate changes but not the first paint. */
export function useMounted() {
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; }, []);
  return mounted;
}
