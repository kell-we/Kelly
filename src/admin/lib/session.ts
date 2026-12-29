/**
 * Who is signed in to the admin.
 *
 * Clickable prototype: no real accounts and no real emails. Someone on the Accounts page signs in with their email
 * and the demo code. Everyone uses the same sign-in page: the email decides if they're Ecomdy staff or a partner. The session itself is kept by lib/sessionStore.
 * The accounts themselves reset on refresh, so a kept session is checked against them once (`checkSession`).
 */
import { api } from "@shared/api";
import type { Agent, ID } from "@shared/types";
import { BASE_PATH, OLD_BASE_PATH, OVERVIEW_PATH, SIGN_IN_PATH } from "./me";
import { getSession, storeSession, type Session } from "./sessionStore";
import { isActiveMember, isRemoved } from "./settings";
import { changed, flushHeld } from "./store";

export { useSession, type Session } from "./sessionStore";

function set(next: Session | null) {
  storeSession(next);
  changed(); // every screen re-reads its data as the new person
}

/** Another person takes over (or nobody): replies still in their Undo time go out as the person who wrote them. */
function change(next: Session | null) {
  flushHeld();
  set(next);
}

async function sessionOf(a: Agent): Promise<Session> {
  const partner = a.team === "partner";
  return {
    agentId: a.id, firstName: a.firstName,
    role: partner ? null : a.role ?? "agent",
    partnerId: partner ? a.partnerId : null,
    company: partner ? (await api.listPartners()).find((p) => p.id === a.partnerId)?.name ?? "Partner" : null,
  };
}

/** After a refresh: the kept session's account may be gone, off or changed, because the sample data starts over. */
async function checkSession() {
  const kept = getSession();
  if (!kept) return;
  const a = (await api.listAgents()).find((x) => x.id === kept.agentId);
  const fresh = a && isActiveMember(a) ? await sessionOf(a) : null;
  if (getSession() !== kept) return; // someone else signed in meanwhile
  if (!fresh) change(null);
  else if (JSON.stringify(fresh) !== JSON.stringify(kept)) set(fresh);
}
checkSession().catch(() => {});

/** An Admin corrected their own name (lib/accounts). */
export function renameSession(firstName: string) {
  const session = getSession();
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
  if (next?.startsWith(OLD_BASE_PATH)) return afterSignInPath(next.replace(OLD_BASE_PATH, BASE_PATH));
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
  const all = await api.listAgents();
  return checkCanSignIn(all.find((a) => a.email?.toLowerCase() === value && !isRemoved(a.id)));
}

/** Step 2, the code was right: sign in as that person (checked again). An Invited person becomes Active. */
export async function signInAs(id: ID): Promise<void> {
  checkCanSignIn((await api.listAgents()).find((a) => a.id === id));
  change(await sessionOf(await api.updateAgent(id, { status: "active", lastSignInAt: new Date().toISOString() })));
}

/** Prototype only ("Switch user" in the user menu): become another active person on your own team, without a code. Not a sign-in. */
export async function switchUser(person: Agent) {
  const session = getSession();
  if (!session) throw new Error("Sign in first.");
  if (!isActiveMember(person)) throw new Error("You can only switch to someone who can sign in.");
  if (person.partnerId !== session.partnerId) throw new Error("You can only switch to someone on your own team.");
  change(await sessionOf(person));
}

/** Set by Sign out, so the layout sends you to plain /admin (no ?next=). The sign-in page clears it when it opens. */
let signedOutOnPurpose = false;
export const clearSignedOut = () => { signedOutOnPurpose = false; };

export function signOut() {
  signedOutOnPurpose = true;
  change(null);
}
