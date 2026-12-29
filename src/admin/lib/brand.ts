/**
 * Whose name and logo the admin shows: menu, welcome, loading page and browser tab all use this one rule.
 * - Nobody signed in: "Support Center", with a neutral chat icon.
 * - A partner: their company. A partner never gets Ecomdy's name or logo.
 * - Ecomdy staff: Ecomdy.
 */
import { useLayoutEffect } from "react";
import type { ID } from "@shared/types";
import ecomdyLogo from "../assets/ecomdy-logo.png";
import type { Session } from "./sessionStore";

/** Partner logos (square image). None yet: a partner without one gets its initial. */
const PARTNER_LOGOS: Partial<Record<ID, string>> = {};

export interface Brand {
  name: string;
  /** null = draw the initial (or, for "neutral", the chat icon). */
  logo: string | null;
  kind: "neutral" | "partner" | "ecomdy";
}

export function brandOf(session: Session | null): Brand {
  if (!session) return { name: "Support Center", logo: null, kind: "neutral" };
  if (session.partnerId) return { name: session.company ?? "Support Center", logo: PARTNER_LOGOS[session.partnerId] ?? null, kind: "partner" };
  return { name: "Ecomdy", logo: ecomdyLogo, kind: "ecomdy" };
}

export const initialOf = (name: string) => [...name.trim()][0]?.toUpperCase() ?? "";

/** The main colour (theme.css --color-main): an icon in the browser tab can't read CSS variables. */
const MAIN = "#2f2bc6";
export const CHAT_PATH = "M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16h0A2.5 2.5 0 0 1 4 13.5z";
const svg = (body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`)}`;
const escapeXml = (t: string) => t.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

function tabIcon(b: Brand): string {
  if (b.logo) return b.logo;
  if (b.kind === "neutral") return svg(`<path d="${CHAT_PATH}" fill="${MAIN}"/><g fill="#fff"><circle cx="8.5" cy="9.5" r="1.25"/><circle cx="12" cy="9.5" r="1.25"/><circle cx="15.5" cy="9.5" r="1.25"/></g>`);
  return svg(`<rect width="24" height="24" rx="6" fill="${MAIN}"/><text x="12" y="17" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-size="14" font-weight="700" fill="#fff">${escapeXml(initialOf(b.name))}</text>`);
}

const link = () => document.querySelector<HTMLLinkElement>('link[rel="icon"]');
/** What the tab says outside the admin (index.html). Put back when the admin is left. */
const outside = { title: document.title, icon: link()?.getAttribute("href") ?? null, type: link()?.getAttribute("type") ?? null };

/** The page's own name, before the brand: "Inbox". null while the admin itself is loading. */
let page: string | null = null;
let brandName = "";
const writeTitle = () => { document.title = page && page !== brandName ? `${page} · ${brandName}` : brandName; };

export function setPageName(name: string) {
  page = name;
  if (brandName) writeTitle();
}

/** The browser tab's icon and name. Used once, around every admin page, so it changes before anything is painted. */
export function useBrandTab(brand: Brand) {
  useLayoutEffect(() => {
    brandName = brand.name;
    writeTitle();
    const el = link();
    if (!el) return;
    el.removeAttribute("type"); // an svg or a png
    el.href = tabIcon(brand);
  }, [brand.name, brand.logo, brand.kind]); // eslint-disable-line react-hooks/exhaustive-deps -- these three are the brand
  useLayoutEffect(() => () => {
    page = null;
    brandName = "";
    document.title = outside.title;
    const el = link();
    if (!el || outside.icon === null) return;
    el.setAttribute("href", outside.icon);
    if (outside.type) el.setAttribute("type", outside.type);
  }, []);
}
