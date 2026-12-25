import { Navigate, useLocation } from "react-router-dom";
import { isEcomdyAppeal, isEscalatedToEcomdy, requestStatus } from "../lib/requests";
import { ECOMDY_HOME_PATH, ECOMDY_OVERVIEW_PATH, PARTNER_OVERVIEW_PATH, signInPathFor, useSession } from "../lib/session";
import { Shell, type NavItem } from "./Shell";
import ecomdyMark from "../assets/ecomdy-logo.png";

const B = ECOMDY_HOME_PATH; // "/admin/ecomdy"
const under = (path: string) => (p: string) => p === path || p.startsWith(`${path}/`);

/** Ecomdy sidebar (sitemap v2). Every page is real; Chatbot knowledge and Settings reuse the partner pages. */
const nav: NavItem[] = [
  // Overview first: signing in lands here (the Inbox keeps its address).
  { to: `${B}/overview`, label: "Overview", icon: "overview", match: under(`${B}/overview`) },
  // Inbox stays active on request detail, which belongs to it.
  { to: B, label: "Inbox", icon: "inbox", match: (p) => p === B || p === `${B}/` || p.startsWith(`${B}/requests`) },
  // Count: escalated partner requests not solved yet (same as the Escalated page's open rows).
  { to: `${B}/escalated`, label: "Escalated", icon: "escalated", match: under(`${B}/escalated`),
    count: (all) => all.filter((c) => isEscalatedToEcomdy(c) && requestStatus(c) !== "solved").length },
  // Count: appeals of Ecomdy's blocks still waiting for a decision (the Appeals page's "To decide" tab).
  { to: `${B}/appeals`, label: "Appeals", icon: "appeals", match: under(`${B}/appeals`),
    count: (all) => all.filter((c) => isEcomdyAppeal(c) && requestStatus(c) !== "solved").length, countLabel: "to decide" },
  { to: `${B}/common-issues`, label: "Common issues", icon: "commonIssues", match: under(`${B}/common-issues`) },
  { to: `${B}/library`, label: "Chatbot knowledge", icon: "library", match: under(`${B}/library`) },
  { to: `${B}/settings`, label: "Settings", icon: "settings", match: under(`${B}/settings`), adminsOnly: true },
];

/**
 * Ecomdy staff layout: Ecomdy's own door, so it shows Ecomdy's logo.
 * Signed out → the sign-in page (/admin), which comes back here after signing in. Partner people → their own Overview.
 */
export function EcomdyLayout() {
  const session = useSession();
  const { pathname, search } = useLocation();
  if (!session) return <Navigate to={signInPathFor(pathname, search)} replace />;
  if (session.side === "partner") {
    // A request's direct link from Ecomdy's side opens the same request on the partner's (if they may see it).
    const id = /^\/admin\/ecomdy\/(?:requests|escalated|appeals)\/([^/]+)\/?$/.exec(pathname)?.[1];
    return <Navigate to={id ? `/admin/requests/${encodeURIComponent(id)}${search}` : PARTNER_OVERVIEW_PATH} replace />;
  }
  return (
    <Shell
      key={session.agentId}
      session={session}
      base={B}
      inbox={B}
      logo={{ label: "Ecomdy logo", alt: "Ecomdy logo", brand: { mark: ecomdyMark, name: "Ecomdy", to: ECOMDY_OVERVIEW_PATH } }}
      nav={nav}
      roleLabel={session.role === "admin" ? "Ecomdy admin" : "Ecomdy agent"}
    />
  );
}
