import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import s from "./Toasts.module.css";

/**
 * Admin toasts: one stack at the top right, under the header, newest on top, at most 3. A page whose <main> has
 * data-toasts="bottom" (Accounts) gets it at the bottom right.
 * - Success: slides + fades in (200ms), stays 4 seconds, fades out (300ms). The timer pauses while the mouse is
 *   over it and starts again (a full 4s) when the mouse leaves.
 * - With an action (Undo, lib/actions): stays 5 seconds, the same rules. `onGone` runs when it goes without the action
 *   being used (time up, × or pushed out by newer toasts), so a held reply is sent then.
 * - Error: stays until closed, so staff don't miss it.
 * - Every toast has a × to close it early; success has a green check, error a red alert icon.
 * - Reduced motion: no slide, just a quick fade (CSS).
 *
 * Pages keep their own `notice` state and pass it to useToast(notice, render): each new notice becomes one toast.
 */

export type ToastKind = "ok" | "error";
interface Toast { id: number; kind: ToastKind; content: ReactNode; action?: { label: string; onClick: () => void }; onGone?: () => void; /** How long a success stays. Default: 4 seconds. */ ms?: number }

const SHOW_MS = 4000;
export const UNDO_MS = 5000;
const EXIT_MS = 300;
const MAX = 3;

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => toasts;

/** Shows a toast. Returns its id. */
export function showToast(t: Omit<Toast, "id">): number {
  const id = nextId++;
  // Newest first; the oldest beyond 3 go.
  const all = [{ ...t, id }, ...toasts];
  toasts = all.slice(0, MAX);
  emit();
  all.slice(MAX).forEach(gone);
  return id;
}

/** Runs a toast's onGone once. */
const finished = new Set<number>();
function gone(t: Toast) {
  if (finished.has(t.id)) return;
  finished.add(t.id);
  t.onGone?.();
}

export function closeToast(id: number) {
  if (!toasts.some((t) => t.id === id)) return;
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/**
 * Bridge from a page's notice state: every new (non-null) notice object shows one toast.
 * `render` turns it into the toast's kind, text and optional action. Clearing the notice doesn't remove a toast:
 * it leaves on its own timer (success) or with its × (error).
 */
export function useToast<T>(notice: T | null | undefined, render: (n: T) => Omit<Toast, "id">) {
  const shown = useRef<T | null>(null);
  const renderRef = useRef(render);
  renderRef.current = render;
  useEffect(() => {
    if (notice == null || notice === shown.current) return; // same notice (React StrictMode re-runs effects) → once
    shown.current = notice;
    showToast(renderRef.current(notice));
  }, [notice]);
}

/** The stack. Rendered once, by the admin layout (layout/Shell). */
export function ToastHost() {
  const list = useSyncExternalStore(subscribe, snapshot, snapshot);
  // Another person signs in (or out): their toasts, and their Undo buttons, don't carry over.
  useEffect(() => () => { const old = toasts; toasts = []; old.forEach(gone); }, []);
  return (
    <div className={s.stack} data-toast-stack>
      {list.map((t) => <ToastItem key={t.id} toast={t} />)}
    </div>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const [leaving, setLeaving] = useState(false);
  const [hovered, setHovered] = useState(false);
  const leave = useRef(0);

  function close(used = false) {
    if (leaving) return;
    if (used) finished.add(toast.id); else gone(toast);
    setLeaving(true);
    leave.current = window.setTimeout(() => closeToast(toast.id), EXIT_MS);
  }

  // Success: 4 seconds, paused while hovered (leaving the toast starts a fresh 4 seconds). Errors stay.
  useEffect(() => {
    if (toast.kind === "error" || hovered || leaving) return;
    const t = window.setTimeout(() => close(), toast.ms ?? (toast.action ? UNDO_MS : SHOW_MS));
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hovered, leaving, toast.kind]);
  useEffect(() => () => window.clearTimeout(leave.current), []);

  const isError = toast.kind === "error";
  return (
    <div
      className={`${s.toast} ${isError ? s.error : s.ok} ${leaving ? s.leaving : ""}`}
      role={isError ? "alert" : "status"}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span className={s.icon} aria-hidden="true">
        {isError ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5" /><path d="M12 16.5h.01" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.5 2.5L16 9.5" />
          </svg>
        )}
      </span>
      <span className={s.text}>
        {isError && <span className="sr-only">Error: </span>}
        {toast.content}
        {toast.action && (
          <> · <button type="button" className={s.action} disabled={leaving} onClick={() => { toast.action!.onClick(); close(true); }}>{toast.action.label}</button></>
        )}
      </span>
      <button type="button" className={s.close} aria-label="Close message" onClick={() => close()}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}
