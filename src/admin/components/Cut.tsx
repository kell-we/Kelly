import { useEffect, useRef, type ReactNode } from "react";

/**
 * Text that may end in "…". `data-cut` (on this, or on any element that cuts its own text) makes the tooltip host
 * (components/Hint) show the full text on hover and keyboard focus, only while it really is cut.
 * `tab`: also a Tab stop while it's cut, for rows with nothing else to focus.
 */
export function Cut({ className, tab = false, children }: { className?: string; tab?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!tab || !el) return;
    const check = new ResizeObserver(() => { if (isCut(el)) el.tabIndex = 0; else el.removeAttribute("tabindex"); });
    check.observe(el);
    return () => check.disconnect();
  }, [tab, children]);
  return <span ref={ref} className={className} data-cut>{children}</span>;
}

export const isCut = (el: HTMLElement) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 2;
