import { useLayoutEffect, useRef, type HTMLAttributes } from "react";
import { prefersReducedMotion } from "../lib/motion";

/**
 * A number badge (sidebar, tabs). The page gives the colours; they never change with the number.
 * When the number changes it bumps once (200ms, scale only). At 0 there's no badge.
 */
export function CountBadge({ n, children, ...rest }: { n: number } & HTMLAttributes<HTMLSpanElement>) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(n);
  useLayoutEffect(() => {
    if (last.current === n) return;
    last.current = n;
    if (!prefersReducedMotion()) ref.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 200, easing: "ease-out" });
  }, [n]);
  return n > 0 ? <span ref={ref} {...rest}>{children ?? n}</span> : null;
}
