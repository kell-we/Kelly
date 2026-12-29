import { useEffect } from "react";
import { setPageName } from "./brand";

/** Pages by the last part of their address. The bare address ("/admin/app") is its Inbox. */
const NAMES: Record<string, string> = {
  app: "Inbox", overview: "Overview", requests: "All requests", appeals: "Appeals",
  "common-issues": "Common issues", library: "Chatbot knowledge", settings: "Settings", accounts: "Accounts",
};

/** "/admin/app" → "Inbox", "/admin/app/requests/c-29" → "Request #c-29". */
export function pageName(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean).slice(1);
  const rest = parts[0] === "app" && parts.length > 1 ? parts.slice(1) : parts;
  if (rest.length === 2 && ["requests", "appeals"].includes(rest[0])) return `Request #${rest[1]}`;
  return (rest.length === 1 && NAMES[rest[0]]) || "Page not found";
}

/** The browser tab: "Inbox · Brightway Ads". The part after the dot, and the icon: lib/brand. */
export function usePageTitle(name: string) {
  useEffect(() => { setPageName(name); }, [name]);
}
