import { useEffect, useState } from "react";
import s from "./Hint.module.css";

/**
 * Tooltips for the whole admin: put data-hint="Solve" (and data-hint-key="S" for its shortcut) on anything.
 * data-hint-side="right" puts it beside (sidebar), else above. One host (layout/Shell) draws it, fixed on top of the
 * page, so table cells can't cut it off. Shows on hover and keyboard focus; hides on scroll, click and Esc.
 * It's an extra: the element still needs its own accessible name.
 */
interface Tip { el: HTMLElement; text: string; key?: string; x: number; y: number; side: "top" | "bottom" | "right" }

export function HintHost() {
  const [tip, setTip] = useState<Tip | null>(null);
  useEffect(() => {
    let wait = 0;
    const find = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>("[data-hint]") : null);
    const show = (el: HTMLElement) => {
      const text = el.dataset.hint;
      if (!text || !el.isConnected) return;
      const r = el.getBoundingClientRect();
      const side = el.dataset.hintSide === "right" ? "right" : r.top < 110 ? "bottom" : "top";
      setTip({
        el, text, key: el.dataset.hintKey, side,
        x: side === "right" ? r.right + 10 : Math.min(window.innerWidth - 24, Math.max(24, r.left + r.width / 2)),
        y: side === "right" ? r.top + r.height / 2 : side === "top" ? r.top - 8 : r.bottom + 8,
      });
    };
    const hide = () => { window.clearTimeout(wait); setTip(null); };
    const over = (e: PointerEvent) => {
      const el = find(e.target);
      window.clearTimeout(wait);
      if (!el || e.pointerType === "touch") { setTip(null); return; }
      wait = window.setTimeout(() => show(el), 120);
    };
    const focus = (e: FocusEvent) => { const el = find(e.target); if (el && (e.target as Element).matches(":focus-visible")) show(el); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.clearTimeout(wait);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);
  if (!tip || !tip.el.isConnected) return null;
  return (
    <span className={`${s.tip} ${s[tip.side]}`} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
      {tip.text}{tip.key && <kbd className={s.key}>{tip.key}</kbd>}
    </span>
  );
}
