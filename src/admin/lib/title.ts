import { useEffect } from "react";

/** What the tab says before any admin page has named itself (index.html). Put back when the admin is left. */
const outside = document.title;

/** Pages by the last part of their address (both sides). The bare Ecomdy address ("/admin/ecomdy") is its Inbox. */
const NAMES: Record<string, string> = {
  ecomdy: "Inbox", inbox: "Inbox", overview: "Overview", requests: "All requests", escalated: "Escalated", appeals: "Appeals",
  "common-issues": "Common issues", library: "Chatbot knowledge", settings: "Settings", accounts: "Accounts",
};

/** "/admin/inbox" → "Inbox", "/admin/requests/c-29" → "Request #c-29". */
export function pageName(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean).slice(1);
  const rest = parts[0] === "ecomdy" && parts.length > 1 ? parts.slice(1) : parts;
  if (rest.length === 2 && ["requests", "escalated", "appeals"].includes(rest[0])) return `Request #${rest[1]}`;
  return (rest.length === 1 && NAMES[rest[0]]) || "Page not found";
}

/** The browser tab: "Inbox · Support Center". No company name in it: partners see it too (white label). */
export function usePageTitle(name: string) {
  useEffect(() => { document.title = `${name} · Support Center`; }, [name]);
  useEffect(() => () => { document.title = outside; }, []);
}
