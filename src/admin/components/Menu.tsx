import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import s from "./Menu.module.css";

/** Where floating things are drawn: inside the admin theme (its colours, fonts, reduced motion), outside moving parents. */
export const themeRoot = () => document.querySelector(".admin-theme") ?? document.body;

/**
 * Under (or over) an element, or at the mouse. `button`: the button that opened it; the menu then lines up with its
 * right edge, the button's own click closes it again, and focus goes back to it.
 */
export type MenuAt = { x: number; y: number; /** Right-clicked row: focus goes back to it. */ row?: HTMLElement } | { rect: DOMRect; button?: HTMLElement };

export interface MenuItem {
  id: string;
  label: string;
  /** Drawn instead of the plain label (e.g. the coloured urgency dot + word). */
  view?: ReactNode;
  icon?: ReactNode;
  /** Small grey text on the right ("3 open", a date) */
  note?: string;
  /** The shortcut key, shown on the right. */
  hint?: string;
  /** Pickers: the current value gets a check. */
  checked?: boolean;
  /** Can't be picked: why. */
  off?: string;
  line?: boolean;
  /** Can't be undone (Remove): red. */
  danger?: boolean;
  onPick: () => void;
}

/** The bar at the top of every page: a button behind it is out of view. */
const HEADER = 64;

/** Under the button (or at the mouse), over it when there's no room, and always whole on the screen. */
function place(el: HTMLElement, at: MenuAt): { left: number; top: number } {
  const { offsetWidth: w, offsetHeight: h } = el;
  const pad = 8;
  const left = !("rect" in at) ? at.x : at.button ? at.rect.right - w : at.rect.left;
  const below = "rect" in at ? at.rect.bottom + 4 : at.y;
  const above = "rect" in at ? at.rect.top - 4 - h : at.y - h;
  return {
    left: Math.max(pad, Math.min(left, Math.min(window.innerWidth, document.body.getBoundingClientRect().right) - w - pad)), // body: without the scrollbar
    top: below + h <= window.innerHeight - pad ? below : Math.max(pad, above),
  };
}

/**
 * The one small floating menu: pickers (urgency, owner, remind me) and the row menu (right-click or ⋯).
 * Mouse: click to pick, click outside to close. Keyboard: ↑ ↓ Home End, Enter / Space, Esc, an item's own key (U, S…), first letter.
 * Focus goes in when it opens and back when it closes. When the page scrolls, it stays with the button that opened it (a
 * trackpad still gliding must not close it) and closes once that button is out of view. Opened at the mouse, it closes.
 */
export function Menu({ at, label, items, onClose }: { at: MenuAt; label: string; items: MenuItem[]; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => setPos(place(ref.current!, at)), [at]);

  useEffect(() => {
    const button = "rect" in at ? at.button : undefined;
    const before = button ?? ("rect" in at ? undefined : at.row) ?? (document.activeElement as HTMLElement | null); // Safari doesn't focus a clicked button
    const el = ref.current!;
    const out = (e: Event) => {
      const to = e.target as Node;
      if (!el.contains(to) && !(e.type === "pointerdown" && button?.contains(to))) close.current();
    };
    const scrolled = (e: Event) => {
      if (!button) { out(e); return; }
      if (el.contains(e.target as Node)) return;
      const rect = button.getBoundingClientRect();
      if (rect.bottom < HEADER || rect.top > window.innerHeight) close.current();
      else setPos(place(el, { rect, button }));
    };
    const away = () => close.current();
    document.addEventListener("pointerdown", out);
    window.addEventListener("scroll", scrolled, true);
    window.addEventListener("resize", away);
    return () => {
      document.removeEventListener("pointerdown", out);
      window.removeEventListener("scroll", scrolled, true);
      window.removeEventListener("resize", away);
      if (before?.isConnected && (el.contains(document.activeElement) || document.activeElement === document.body)) before.focus({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, []);

  // Focus goes in once it's placed. Until then it's see-through, not visibility: hidden: with "reduce motion" on, that
  // lasts a moment longer (theme.css), the focus was lost and Esc did nothing.
  const placed = pos !== null;
  useEffect(() => {
    if (!placed) return;
    const all = [...ref.current!.querySelectorAll<HTMLElement>("[data-item]")];
    (all.find((x) => x.getAttribute("aria-checked") === "true") ?? all[0])?.focus({ preventScroll: true });
  }, [placed]);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const all = [...ref.current!.querySelectorAll<HTMLElement>("[data-item]")];
    const i = all.indexOf(document.activeElement as HTMLElement);
    const go = (n: number) => { e.preventDefault(); all[(n + all.length) % all.length]?.focus(); };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(all.length - 1);
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); onClose(); }
    else if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey) {
      // The key shown next to an item runs it, like outside the menu. Never while held down (it may have opened this menu).
      const own = items.findIndex((it) => it.hint?.toLowerCase() === e.key.toLowerCase());
      if (own >= 0) { e.preventDefault(); all[own].focus(); if (!e.repeat && !e.altKey && !e.shiftKey) all[own].click(); return; }
      const n = [...all.slice(i + 1), ...all.slice(0, i + 1)].find((x) => x.dataset.item!.toLowerCase().startsWith(e.key.toLowerCase()));
      if (n) { e.preventDefault(); n.focus(); }
    }
  }

  return createPortal(
    <div ref={ref} role="menu" aria-label={label} className={`${s.menu} motion-pop`} onKeyDown={onKey}
      onContextMenu={(e) => e.preventDefault()}
      style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, opacity: 0 }}>
      <p className={s.title} aria-hidden="true">{label}</p>
      {items.map((it) => (
        <button key={it.id} type="button" data-item={it.label} tabIndex={-1}
          role={it.checked === undefined ? "menuitem" : "menuitemradio"} aria-checked={it.checked}
          aria-disabled={it.off ? true : undefined} title={it.off}
          className={`${s.item} ${it.line ? s.line : ""} ${it.danger ? s.danger : ""}`}
          onMouseMove={(e) => { if (document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true }); }}
          onClick={() => { if (it.off) return; onClose(); it.onPick(); }}>
          {it.icon && <span className={s.icon}>{it.icon}</span>}
          <span className={s.label}>{it.view ?? it.label}</span>
          {(it.off || it.note) && <span className={s.note}>{it.off ?? it.note}</span>}
          {it.checked && <span className={s.check} aria-hidden="true">✓</span>}
          {it.hint && !it.off && <kbd className={s.key}>{it.hint}</kbd>}
        </button>
      ))}
    </div>,
    themeRoot(),
  );
}
