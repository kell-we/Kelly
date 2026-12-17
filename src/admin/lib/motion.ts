/**
 * Motion helpers for the admin (CSS does the moving; see "Motion" in ../theme.css).
 * Rule: motion never delays input. Leaving elements stay a moment only to fade, can't be clicked,
 * and vanish at once with reduced motion.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

/**
 * Page entrance (CSS: "Page entrance" in ../theme.css). Spread `attrs` on the page's <main>, and put the marker
 * classes on its parts: enter-title, enter-filters, enter-cards (on the stat cards' row), enter-tabs, enter-rows
 * (on the tbody or list), or enter + --enter-delay for anything else.
 * `ready`: the data is in (or failed). The entrance stays on until the data is in and its last row has come in;
 * then it switches off, so later changes (tabs, filters, sort, search) never replay it.
 * `cards`: how many stat cards (0 = none); `tabs`: the page has tabs. They set when the tabs and rows start.
 */
export const ENTRANCE = { duration: 500, filters: 60, cardsAt: 120, cardGap: 60, rowGap: 40, staggeredRows: 10 } as const;

export function useEntrance(ready: boolean, { cards = 0, tabs = false }: { cards?: number; tabs?: boolean } = {}) {
  const [on, setOn] = useState(true);
  const afterCards = cards > 0 ? ENTRANCE.cardsAt + ENTRANCE.cardGap * cards : ENTRANCE.cardsAt;
  const tabsAt = afterCards;
  const rowsAt = tabs ? tabsAt + ENTRANCE.cardGap : afterCards;
  const lastRowDone = rowsAt + ENTRANCE.rowGap * (ENTRANCE.staggeredRows - 1) + ENTRANCE.duration;
  useEffect(() => {
    if (!ready || !on) return;
    const t = window.setTimeout(() => setOn(false), lastRowDone + 50);
    return () => window.clearTimeout(t);
  }, [ready, on, lastRowDone]);
  return {
    on,
    attrs: {
      "data-entering": on ? "" : undefined,
      style: { "--enter-tabs": `${tabsAt}ms`, "--enter-rows": `${rowsAt}ms` } as CSSProperties,
    },
  };
}

/** For a list that changes with tabs / filters / sort / search: key it by `key` and add this class, so after the
 * first change it crossfades (150ms, .motion-fade) instead of popping. Never on the first paint (the entrance does that). */
export function useSwapFade(key: string): string {
  const first = useRef(key);
  const changed = useRef(false);
  if (key !== first.current) changed.current = true;
  return changed.current ? "motion-fade" : "";
}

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
