import { Navigate, useLocation } from "react-router-dom";
import { doorForPartner, ECOMDY_HOME_PATH, PARTNER_INBOX_PATH, PARTNER_OVERVIEW_PATH, partnerDoors, signInPathFor, useSession } from "../lib/session";
import { me } from "../lib/me";
import { inTab } from "../lib/requests";
import { Shell, type NavItem } from "./Shell";

const isInbox = (p: string) => p === PARTNER_INBOX_PATH || p === `${PARTNER_INBOX_PATH}/`;

/** "/admin/requests/c-12" → "c-12": a request's direct link on the partner side. */
const requestIdIn = (p: string) => /^\/admin\/requests\/([^/]+)\/?$/.exec(p)?.[1] ?? null;

const nav: NavItem[] = [
  // Overview first: signing in lands here. /admin is the sign-in page, so the Inbox lives at /admin/inbox.
  { to: PARTNER_OVERVIEW_PATH, label: "Overview", icon: "overview", match: (p) => p.startsWith("/admin/overview") },
  // Inbox stays active on request detail, which belongs to it. Count: your open ones (= the Mine tab; every request has an owner).
  { to: PARTNER_INBOX_PATH, label: "Inbox", icon: "inbox", match: (p) => isInbox(p) || p.startsWith("/admin/requests"), group: "Work",
    count: { of: (r) => inTab(r, "mine", me.agentId), words: "open for you" } },
  { to: "/admin/library", label: "Chatbot knowledge", icon: "library", match: (p) => p.startsWith("/admin/library"), group: "Improve" },
  { to: "/admin/settings", label: "Settings", icon: "settings", match: (p) => p.startsWith("/admin/settings"), pinned: true, adminsOnly: true },
];

/**
 * Partner admin layout. White label: the partner's own logo goes in the box. Never show "Ecomdy" as a brand here.
 * Signed out → the sign-in page (/admin), which comes back here after signing in. Ecomdy staff → their own Inbox,
 * except a request's direct link (/admin/requests/<id>): that opens the same request on Ecomdy's side, and Request
 * detail then moves it to the list it belongs to (/admin/ecomdy/escalated/<id>, /appeals/<id> or /requests/<id>).
 */
export function AdminLayout() {
  const session = useSession();
  const { pathname, search } = useLocation();
  if (!session) return <Navigate to={signInPathFor(pathname, search)} replace />;
  if (session.side === "ecomdy") {
    const id = requestIdIn(pathname);
    return <Navigate to={id ? `${ECOMDY_HOME_PATH}/requests/${encodeURIComponent(id)}${search}` : ECOMDY_HOME_PATH} replace />;
  }
  const door = partnerDoors[session.door] ?? doorForPartner(session.partnerId);
  // A new person starts a fresh shell (count, menus), so nothing from the last person stays on screen.
  return (
    <Shell
      key={session.agentId}
      session={session}
      base="/admin"
      inbox={PARTNER_INBOX_PATH}
      logo={{ label: door.logoLabel, alt: door.logoAlt ?? "Partner logo", url: door.logoUrl, svg: door.logoSvg, to: PARTNER_OVERVIEW_PATH }}
      nav={nav}
      roleLabel={session.role === "admin" ? "Admin" : "Agent"}
    />
  );
}
