import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { api } from "@shared/api";
import type { ID } from "@shared/types";

/**
 * Customer sign-in for the PREVIEW (no backend yet).
 *
 * Real plan (TO CONFIRM, skill file section 5): customers sign in on the website with their email and a
 * one-time code sent to that email. Here the code is not emailed: every demo account uses DEMO_CODE.
 * An email "has an account" when the mock data knows it (api.checkEmail → knownAccount).
 * The session is kept in localStorage so a refresh keeps you signed in. Replace this file when the
 * backend team's sign-in exists; the pages only use useSession().
 */
export const DEMO_CODE = "123456";

/** Demo accounts from the mock data (src/shared/mock/data.ts). */
export const DEMO_ACCOUNTS = [
  { email: "ecomdy@gmail.com", note: "4 chats: needs your reply, with the team, a request, and a solved chat" },
  { email: "ecomdy1@gmail.com", note: "1 chat: the team replied" },
  { email: "ecomdy2@gmail.com", note: "1 chat: an account appeal (blocked account)" },
];

export interface SignedInCustomer {
  email: string;
  /** Display name. Mock customers have no name, so it comes from the email (ecomdy@gmail.com → Ecomdy, ecomdy1@gmail.com → Ecomdy 1). */
  name: string;
  firstName: string;
  productIds: ID[];
}

export type SignInResult = "ok" | "wrong_code" | "no_account";

interface Session {
  customer: SignedInCustomer | null;
  signIn: (email: string, code: string) => Promise<SignInResult>;
  signOut: () => void;
}

const KEY = "sc.customerSession";
const Ctx = createContext<Session | null>(null);

function nameFromEmail(email: string): string {
  return email.split("@")[0].replace(/([a-z])(\d)/gi, "$1 $2").split(/[._\s-]+/).filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

function load(): SignedInCustomer | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<SignedInCustomer | null>(load);

  const signIn = useCallback(async (email: string, code: string): Promise<SignInResult> => {
    const found = await api.checkEmail(email);
    if (!found.knownAccount) return "no_account";
    if (code.trim() !== DEMO_CODE) return "wrong_code";
    const name = nameFromEmail(found.email);
    const firstName = /^\S+ \d+$/.test(name) ? name : name.split(" ")[0]; // "Ecomdy 1" stays whole
    const c: SignedInCustomer = { email: found.email, name, firstName, productIds: found.productIds };
    localStorage.setItem(KEY, JSON.stringify(c));
    setCustomer(c);
    return "ok";
  }, []);

  const signOut = useCallback(() => { localStorage.removeItem(KEY); setCustomer(null); }, []);

  const value = useMemo(() => ({ customer, signIn, signOut }), [customer, signIn, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession must be used inside SessionProvider");
  return s;
}
