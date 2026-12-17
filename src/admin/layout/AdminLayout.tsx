import { Navigate, useLocation } from "react-router-dom";
import { doorForPartner, ECOMDY_HOME_PATH, PARTNER_INBOX_PATH, PARTNER_OVERVIEW_PATH, partnerDoors, signInPathFor, useSession } from "../lib/session";
import { Shell, type NavItem } from "./Shell";

const isInbox = (p: string) => p === PARTNER_INBOX_PATH || p === `${PARTNER_INBOX_PATH}/`;

const nav: NavItem[] = [
  // Overview first: signing in lands here. /admin is the sign-in page, so the Inbox lives at /admin/inbox.
  { to: PARTNER_OVERVIEW_PATH, label: "Overview", icon: "overview", match: (p) => p.startsWith("/admin/overview") },
  // Inbox stays active on request detail, which belongs to it.
  { to: PARTNER_INBOX_PATH, label: "Inbox", icon: "inbox", match: (p) => isInbox(p) || p.startsWith("/admin/requests") },
  { to: "/admin/library", label: "Chatbot knowledge", icon: "library", match: (p) => p.startsWith("/admin/library") },
  { to: "/admin/settings", label: "Settings", icon: "settings", match: (p) => p.startsWith("/admin/settings"), adminsOnly: true },
];

/**
 * Partner admin layout. White label: the partner's own logo goes in the box. Never show "Ecomdy" as a brand here.
 * Signed out → the sign-in page (/admin), which comes back here after signing in. Ecomdy staff → their own Inbox.
 */
export function AdminLayout() {
  const session = useSession();
  const { pathname, search } = useLocation();
  if (!session) return <Navigate to={signInPathFor(pathname, search)} replace />;
  if (session.side === "ecomdy") return <Navigate to={ECOMDY_HOME_PATH} replace />;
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
