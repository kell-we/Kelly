/**
 * Keyboard extras (optional: everything has a visible button too). One place for the keys, so tooltips, the right-click
 * menu, Ctrl+K and the "?" sheet always show the same ones.
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

export const KEYS = { assignMe: "A", urgency: "U", reassign: "R", solve: "S", preview: "P" } as const;

/** Typing somewhere, a dialog or menu is open, or Ctrl / ⌘ / Alt is held: shortcuts stay quiet. */
export function shortcutsOff(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat && !/^[jk]$/i.test(e.key)) return true;
  const t = e.target as HTMLElement | null;
  if (t?.closest?.("textarea, select, [contenteditable], input:not([type=checkbox]):not([type=radio]), [role=menu], [role=listbox]")) return true;
  return document.querySelector("dialog[open], [role=menu]") !== null;
}

/** Runs `handler` for key presses, except while typing or in a dialog. Always the latest handler. */
export function useShortcuts(handler: (e: KeyboardEvent) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (!shortcutsOff(e)) ref.current(e); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

// ---------- Actions for the open request (Ctrl+K and single keys) ----------

export interface Command {
  id: string;
  label: string;
  key?: string;
  icon?: ReactNode;
  /** Why it can't run right now (shown, not clickable). */
  off?: string;
  run: () => void;
}
let commands: Command[] = [];
const listeners = new Set<() => void>();

/** The request page gives its actions here; the search bar shows them. Gone again when the page closes. */
export function usePageCommands(next: Command[]) {
  const latest = useRef(next);
  latest.current = next;
  // Re-register only when what's shown changes; `run` always calls the newest one.
  const shape = next.map((c) => `${c.id}|${c.label}|${c.off ?? ""}`).join("\n");
  useEffect(() => {
    const list = latest.current.map((c, i) => ({ ...c, run: () => latest.current[i]?.run() }));
    commands = list;
    listeners.forEach((l) => l());
    return () => { if (commands === list) { commands = []; listeners.forEach((l) => l()); } };
  }, [shape]);
}
export const useCommands = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => commands);
