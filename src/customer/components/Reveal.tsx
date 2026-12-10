import { useRef, type ReactNode } from "react";
import { entering, useScrollProgress } from "../lib/scrollScene";
import s from "./Reveal.module.css";

/**
 * Scroll animation, linked to the scroll position (see lib/scrollScene): as the section comes up the screen
 * it rises, grows from slightly smaller to full size and fades in; scrolling back down the page reverses it.
 * It's fully in place after about a quarter of a screen of scrolling.
 * `stagger`: list items inside (ul > li) follow one after another as you scroll.
 * Reduced motion: shown straight away, no movement.
 */
export function Reveal({ children, className, stagger = false }: { children: ReactNode; className?: string; stagger?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollProgress(ref, entering(0.75));
  return (
    <div ref={ref} className={[className, s.reveal, stagger && s.stagger].filter(Boolean).join(" ")}>
      {children}
    </div>
  );
}
