/**
 * The signed-in person, kept in this browser tab (sessionStorage), so a refresh keeps them signed in.
 * On its own, without the rest of the admin, so the loading page already knows whose name and logo to show.
 * Signing in and out: lib/session.
 */
import { useSyncExternalStore } from "react";
import type { ID } from "@shared/types";
import { setMe } from "./me";

export interface Session {
  agentId: ID;
  firstName: string;
  /** null for a partner: partners have no role, so they never pass an Admin check. */
  role: "admin" | "agent" | null;
  /** Partners only: their company, whose data is all they see. */
  partnerId: ID | null;
  company: string | null;
}

const KEY = "admin-session";
const listeners = new Set<() => void>();

function read(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Session | null;
    return s?.agentId && s.partnerId !== undefined ? s : null;
  } catch {
    return null;
  }
}

let session: Session | null = read();
if (session) setMe(session.agentId, session.partnerId);

export const getSession = () => session;

/** lib/session only: it also refreshes the data. */
export function storeSession(next: Session | null) {
  session = next;
  try {
    if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  } catch { /* private mode: the session just won't survive a refresh */ }
  if (next) setMe(next.agentId, next.partnerId);
  listeners.forEach((fn) => fn());
}

export function useSession(): Session | null {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, getSession);
}
