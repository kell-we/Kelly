import { useEffect, useState } from "react";
import { isCut } from "./Cut";
import s from "./Hint.module.css";

/**
 * Tooltips for the whole admin: put data-hint="Solve" (and data-hint-key="S" for its shortcut) on anything.
 * data-hint-side="right" puts it beside (sidebar), else above. One host (layout/Shell) draws it, fixed on top of the
 * page, so table cells can't cut it off. Shows on hover and keyboard focus; hides on scroll, click and Esc.
 * data-cut on text that can end in "…" (titles, emails, products) shows its full text, only while it's cut. Keyboard
 * focus on a row, or on the title in it, shows everything cut in that row, one per line.
 * It's an extra: the element still needs its own accessible name.
 */
interface Tip { el: HTMLElement; text: string; full?: boolean; key?: string; x: number; y: number; side: "top" | "bottom" | "right" }

export function HintHost() {
  const [tip, setTip] = useState<Tip | null>(null);
  useEffect(() => {
    let wait = 0;
    const find = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>("[data-hint], [data-cut]") : null);
    /** The full text of what's cut: this element, or (keyboard) everything in the focused row. */
    const cutText = (els: Iterable<HTMLElement>) => [...new Set([...els].filter(isCut).map((x) => x.textContent!.trim()))].join("\n");
    const rowCuts = (el: HTMLElement) => {
      const row = el.closest<HTMLElement>("tr, [data-row]") ?? el;
      return [...(row.matches("[data-cut]") ? [row] : []), ...row.querySelectorAll<HTMLElement>("[data-cut]")];
    };
    const show = (el: HTMLElement, cuts?: HTMLElement[]) => {
      const text = el.dataset.hint || cutText(cuts ?? [el]);
      if (!text || !el.isConnected) { setTip(null); return; }
      const full = !el.dataset.hint;
      // A focused row: next to its first cut text, not in the middle of the row.
      const r = ((full && cuts?.find(isCut)) || el).getBoundingClientRect();
      const side = el.dataset.hintSide === "right" ? "right" : r.top < 110 ? "bottom" : "top";
      setTip({
        el, text, full, key: el.dataset.hintKey, side,
        x: side === "right" ? r.right + 10 : full ? Math.max(8, Math.min(window.innerWidth - 368, r.left - 8)) : Math.min(window.innerWidth - 24, Math.max(24, r.left + r.width / 2)),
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
    const showFocus = (t: EventTarget | null) => {
      if (!(t instanceof HTMLElement) || !t.matches(":focus-visible")) return;
      const el = t.closest<HTMLElement>("[data-hint]");
      if (el) show(el);
      // The row, its title, or a button around cut text. Not the row's checkbox, dot or icons.
      else if (t.matches("tr, [data-row], [data-cut], :has([data-cut])")) show(t, rowCuts(t));
    };
    let focusedAt = 0;
    const focus = (e: FocusEvent) => { focusedAt = e.timeStamp; showFocus(e.target); };
    // Focus that scrolls the row into view: its text follows. Any other scroll hides it.
    const scroll = (e: Event) => { hide(); if (e.timeStamp - focusedAt < 400) showFocus(document.activeElement); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    document.addEventListener("pointerover", over);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, true);
    return () => {
      window.clearTimeout(wait);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll, true);
    };
  }, []);
  if (!tip || !tip.el.isConnected) return null;
  return (
    <span className={`${s.tip} ${s[tip.side]} ${tip.full ? s.full : ""}`} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
      {tip.text}{tip.key && <kbd className={s.key}>{tip.key}</kbd>}
    </span>
  );
}
