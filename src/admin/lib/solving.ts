/**
 * The solve animation on a list row, step by step (looks: SolveTick in components/ListTools + ListTools.module.css).
 * The save starts on the click; this only decides when the row leaves. lib/actions solveRequests runs it.
 *
 *   saving   a light runs around the tick (components/EdgeLight): one lap (800ms), or until it's saved
 *   done     green, a white tick draws in (120ms), then a short hold (600ms in all)
 *   fading   the row fades (140ms)
 *   closing  its height closes (220ms)
 *
 * It lives here and not in a page, so it always finishes, also when the person opens another page halfway.
  * The Solve button on the request page plays the first two (WorkButton), then the page shows it as solved.
 */
import { useSyncExternalStore } from "react";
import type { ID } from "@shared/types";

export type SolvePhase = "saving" | "done" | "fading" | "closing";
export const SOLVE_MS = { fade: 140, close: 220 } as const;

let phases: ReadonlyMap<ID, SolvePhase> = new Map();
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** null = finished (or failed): back to normal. */
export function setSolvePhase(ids: ID[], phase: SolvePhase | null) {
  const next = new Map(phases);
  for (const id of ids) if (phase) next.set(id, phase); else next.delete(id);
  phases = next;
  listeners.forEach((fn) => fn());
}
export const isSolving = (id: ID) => phases.has(id);
export const useSolving = () => useSyncExternalStore(subscribe, () => phases);
