/**
 * Who is signed in to the admin, and the two doors in (Sơn's decision: same admin view, two doors).
 *
 * - Partner door (A1): white label, the partner's own logo, never Ecomdy's name.
 * - Ecomdy door (A0): Ecomdy's own staff, with their Lark account.
 *
 * Clickable prototype: no real passwords, no real accounts. Any active teammate's email from the fake
 * data + any password signs you in. The session is kept in this browser tab (sessionStorage), so a
 * refresh keeps you signed in (the fake data itself still resets on refresh).
 */
import { useSyncExternalStore } from "react";
import { api } from "@shared/api";
import type { Agent, ID } from "@shared/types";
import { setMe } from "./me";
import { isRemoved, teamWithLocal } from "./settings";
import { changed } from "./store";
import brightwayLogo from "../assets/brightway-logo.svg?raw";
import brightwayMark from "../assets/brightway-mark.svg?raw";
import brightwayIllustration from "../assets/brightway-illustration.svg?raw";

// ---------- Doors ----------

/**
 * A partner's door. For the demo /admin/login is Brightway's. Later each partner gets its own,
 * e.g. /admin/brightway/login with its own logo: add an entry here and a route that passes it in.
 */
export interface PartnerDoor {
  partnerId: ID;
  loginPath: string;
  /** Text in the grey logo box until the partner's real logo file is added. */
  logoLabel: string;
  /** Real logo file (optional): shown instead of the grey box. */
  logoUrl?: string;
  /**
   * The partner's logo as SVG text (optional; preferred over logoUrl): drawn inline so var(--color-main) follows the
   * partner colour. `full`: mark + name (login, welcome, open sidebar). `mark`: the mark alone (collapsed sidebar).
   */
  logoSvg?: { full: string; mark: string };
  /** What screen readers hear for the logo, e.g. "Brightway Ads". */
  logoAlt?: string;
  /**
   * The partner's own picture for the login's left panel (optional), as SVG text drawn inline (so var(--color-main)
   * gives it the partner's colour), with its alt text and caption.
   */
  photo?: { svg: string; alt: string; title: string; line: string };
  /** Prototype only: which fake emails work at this door. */
  demoHint?: string;
}

export const partnerDoors: Record<string, PartnerDoor> = {
  brightway: {
    partnerId: "pt-bright",
    loginPath: "/admin/login",
    logoLabel: "Brightway Ads",
    // Made-up logo for the made-up sample partner (assets/brightway-*.svg). Not any real company's logo.
    logoSvg: { full: brightwayLogo, mark: brightwayMark },
    logoAlt: "Brightway Ads",
    photo: {
      // Made-up illustration (assets/brightway-illustration.svg): a desk, a chart, chat bubbles. No real photo.
      svg: brightwayIllustration,
      alt: "Brightway Ads team at work",
      title: "Every customer request, in one place.",
      line: "Brightway Ads support team",
    },
    demoHint: "Use hoa.nguyen@brightway.example (Admin) or mai.tran@brightway.example (Agent), with any password.",
  },
};
/** The door /admin/login opens for now. */
export const defaultPartnerDoor = partnerDoors.brightway;

export const ECOMDY_LOGIN_PATH = "/admin/ecomdy-login";
export const ECOMDY_HOME_PATH = "/admin/ecomdy";
/** Where each side lands after signing in (and where the sidebar logo goes). The Inbox keeps its own address. */
export const PARTNER_OVERVIEW_PATH = "/admin/overview";
export const ECOMDY_OVERVIEW_PATH = "/admin/ecomdy/overview";

// ---------- Session ----------

export type Session =
  | { side: "partner"; partnerId: ID; agentId: ID; firstName: string; role: "admin" | "agent"; door: string }
  | { side: "ecomdy"; agentId: ID; firstName: string; role: "admin" | "agent" };

const KEY = "admin-session";
const listeners = new Set<() => void>();

function read(): Session | null {
  try {
    const raw = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(KEY) : null;
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

let session: Session | null = read();
applyToMe(session);

/** Point the shared `me` at the signed-in person (partner or Ecomdy staff). */
function applyToMe(s: Session | null) {
  if (!s) return;
  setMe(s.side === "partner" ? { side: "partner", partnerId: s.partnerId, agentId: s.agentId } : { side: "ecomdy", agentId: s.agentId });
}

function set(next: Session | null) {
  session = next;
  try {
    if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  } catch { /* private mode: the session just won't survive a refresh */ }
  applyToMe(next);
  listeners.forEach((fn) => fn());
  changed(); // every screen re-reads its data as the new person
}

export const getSession = () => session;
export function useSession(): Session | null {
  return useSyncExternalStore((fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => session);
}

/** Where "Sign out" (or being signed out) takes you. */
export function loginPathFor(s: Session | null): string {
  if (s?.side === "ecomdy") return ECOMDY_LOGIN_PATH;
  const door = s ? partnerDoors[s.door] : undefined;
  return door?.loginPath ?? defaultPartnerDoor.loginPath;
}

// ---------- Signing in and out ----------

export class SignInError extends Error {
  constructor(public kind: "unknown" | "invited", message: string) {
    super(message);
  }
}

const doorKey = (door: PartnerDoor) => Object.keys(partnerDoors).find((k) => partnerDoors[k] === door) ?? "brightway";

/** Partner door: any active teammate's email at this partner + any password. */
export async function signInPartner(door: PartnerDoor, email: string): Promise<Session> {
  // Includes people invited in Settings, so they get the "invite not accepted" message too.
  const viewer = { side: "partner", partnerId: door.partnerId, agentId: "" } as const;
  const team = teamWithLocal(await api.listTeam(viewer), viewer);
  const person = team.find((a) => a.email?.toLowerCase() === email.trim().toLowerCase());
  if (!person || isRemoved(person.id)) {
    throw new SignInError("unknown", "We couldn't find that email. Check it, or ask your team admin.");
  }
  if (person.status === "invited") {
    throw new SignInError("invited", "Your invite hasn't been accepted yet. Open the invite email to join.");
  }
  const next: Session = {
    side: "partner", partnerId: door.partnerId, agentId: person.id, firstName: person.firstName,
    role: person.role ?? "agent", door: doorKey(door),
  };
  set(next);
  return next;
}

/** Ecomdy door: "Continue with Lark" signs in a fake Ecomdy staff member (the first admin). */
export async function signInEcomdy(): Promise<Session> {
  const team = await api.listTeam({ side: "ecomdy", agentId: "" });
  const person = team.find((a) => a.role === "admin" && a.status !== "invited") ?? team[0];
  if (!person) throw new Error("No Ecomdy staff in the fake data.");
  const next: Session = { side: "ecomdy", agentId: person.id, firstName: person.firstName, role: person.role ?? "agent" };
  set(next);
  return next;
}

/**
 * Prototype only ("Switch user" in the user menu): become another person on the SAME side, without a password.
 * Partner → only people at the same partner, through the same door. Ecomdy → only Ecomdy staff.
 */
export function switchUser(person: Agent): Session {
  const current = session;
  if (!current) throw new Error("Sign in first.");
  const sameSide = current.side === "ecomdy"
    ? person.team === "ecomdy"
    : person.team === "partner" && person.partnerId === current.partnerId;
  if (!sameSide || person.status === "invited" || isRemoved(person.id)) throw new Error("You can only switch to someone on your own team.");
  const next: Session = current.side === "ecomdy"
    ? { side: "ecomdy", agentId: person.id, firstName: person.firstName, role: person.role ?? "agent" }
    : { ...current, agentId: person.id, firstName: person.firstName, role: person.role ?? "agent" };
  set(next);
  return next;
}

/** Signs out and returns the login page to go to (the door you came in by). */
export function signOut(): string {
  const path = loginPathFor(session);
  set(null);
  return path;
}
