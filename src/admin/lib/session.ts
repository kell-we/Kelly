/**
 * Who is signed in to the admin.
 *
 * Clickable prototype: no real accounts and no real emails. Someone on the Accounts page signs in with their email
 * and the demo code. The session is kept in this browser tab (sessionStorage), so a refresh keeps you signed in.
 * The accounts themselves reset on refresh, so a kept session is checked against them once (`checkSession`).
 */
import { useSyncExternalStore } from "react";
import { api } from "@shared/api";
import type { Agent, ID } from "@shared/types";
import { BASE_PATH, me, OVERVIEW_PATH, SIGN_IN_PATH } from "./me";
import { isActiveMember, isRemoved } from "./settings";
import { changed, flushHeld } from "./store";

export interface Session { agentId: ID; firstName: string; role: "admin" | "agent" }

const KEY = "admin-session";
const listeners = new Set<() => void>();

function read(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Session | null;
    return s?.agentId ? s : null;
  } catch {
    return null;
  }
}

let session: Session | null = read();
if (session) me.agentId = session.agentId;

function set(next: Session | null) {
  session = next;
  try {
    if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  } catch { /* private mode: the session just won't survive a refresh */ }
  if (next) me.agentId = next.agentId;
  listeners.forEach((fn) => fn());
  changed(); // every screen re-reads its data as the new person
}

/** Another person takes over (or nobody): replies still in their Undo time go out as the person who wrote them. */
function change(next: Session | null) {
  flushHeld();
  set(next);
}

const sessionOf = (a: Agent): Session => ({ agentId: a.id, firstName: a.firstName, role: a.role ?? "agent" });

export function useSession(): Session | null {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => session);
}

/** After a refresh: the kept session's account may be gone, off or changed, because the sample data starts over. */
async function checkSession() {
  const kept = session;
  if (!kept) return;
  const a = (await api.listTeam(me)).find((x) => x.id === kept.agentId);
  if (session !== kept) return; // someone else signed in meanwhile
  if (!a || !isActiveMember(a)) change(null);
  else if (a.firstName !== kept.firstName || (a.role ?? "agent") !== kept.role) set(sessionOf(a));
}
checkSession().catch(() => {});

/** An Admin corrected their own name (lib/accounts). */
export function renameSession(firstName: string) {
  if (session) set({ ...session, firstName });
}

// ---------- Where to go ----------

/** The sign-in page, remembering the page that was asked for, so signing in goes back there. */
export function signInPathFor(pathname: string, search = ""): string {
  // Just signed out on purpose: plain /admin, no "come back here".
  return signedOutOnPurpose ? SIGN_IN_PATH : `${SIGN_IN_PATH}?next=${encodeURIComponent(`${pathname}${search}`)}`;
}

/** Where to go after signing in: the remembered admin page, otherwise the Overview. Never another site. */
export function afterSignInPath(next: string | null): string {
  const path = next?.split(/[?#]/)[0];
  return next && (path === BASE_PATH || path?.startsWith(`${BASE_PATH}/`)) ? next : OVERVIEW_PATH;
}

// ---------- Signing in and out ----------

/** Why someone can't sign in: the message is shown as it is. */
export class SignInError extends Error {}

function checkCanSignIn(a: Agent | undefined): Agent {
  if (!a || isRemoved(a.id)) throw new SignInError("This email has no account. Ask an Admin to create one.");
  if (a.status === "off") throw new SignInError("This account is turned off. Ask an Admin.");
  return a;
}

/** Step 1: the account with this email. Throws a SignInError if there's none, or it's turned off. */
export async function findAccount(email: string): Promise<Agent> {
  const value = email.trim().toLowerCase();
  const team = await api.listTeam(me);
  return checkCanSignIn(team.find((a) => a.email?.toLowerCase() === value && !isRemoved(a.id)));
}

/** Step 2, the code was right: sign in as that person (checked again). An Invited person becomes Active. */
export async function signInAs(id: ID): Promise<void> {
  checkCanSignIn((await api.listTeam(me)).find((a) => a.id === id));
  change(sessionOf(await api.updateAgent(id, { status: "active", lastSignInAt: new Date().toISOString() })));
}

/** Prototype only ("Switch user" in the user menu): become another active person, without a code. Not a sign-in. */
export function switchUser(person: Agent) {
  if (!session) throw new Error("Sign in first.");
  if (!isActiveMember(person)) throw new Error("You can only switch to someone who can sign in.");
  change(sessionOf(person));
}

/** Set by Sign out, so the layout sends you to plain /admin (no ?next=). The sign-in page clears it when it opens. */
let signedOutOnPurpose = false;
export const clearSignedOut = () => { signedOutOnPurpose = false; };

export function signOut() {
  signedOutOnPurpose = true;
  change(null);
}
