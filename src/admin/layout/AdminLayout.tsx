import { Navigate } from "react-router-dom";
import { defaultPartnerDoor, ECOMDY_HOME_PATH, PARTNER_OVERVIEW_PATH, partnerDoors, useSession } from "../lib/session";
import { Shell, type NavItem } from "./Shell";

const isInbox = (p: string) => p === "/admin" || p === "/admin/";

const nav: NavItem[] = [
  // Overview first: signing in lands here (the Inbox keeps its address).
  { to: PARTNER_OVERVIEW_PATH, label: "Overview", icon: "overview", match: (p) => p.startsWith("/admin/overview") },
  // Inbox stays active on request detail, which belongs to it.
  { to: "/admin", label: "Inbox", icon: "inbox", match: (p) => isInbox(p) || p.startsWith("/admin/requests") },
  { to: "/admin/library", label: "Chatbot knowledge", icon: "library", match: (p) => p.startsWith("/admin/library") },
  { to: "/admin/settings", label: "Settings", icon: "settings", match: (p) => p.startsWith("/admin/settings"), adminsOnly: true },
];

/**
 * Partner admin layout. White label: the partner's own logo goes in the box. Never show "Ecomdy" as a brand here.
 * Signed out → the partner login. Ecomdy staff → their own Inbox.
 */
export function AdminLayout() {
  const session = useSession();
  if (!session) return <Navigate to={defaultPartnerDoor.loginPath} replace />;
  if (session.side === "ecomdy") return <Navigate to={ECOMDY_HOME_PATH} replace />;
  const door = partnerDoors[session.door] ?? defaultPartnerDoor;
  // A new person starts a fresh shell (count, menus), so nothing from the last person stays on screen.
  return (
    <Shell
      key={session.agentId}
      session={session}
      base="/admin"
      logo={{ label: door.logoLabel, alt: door.logoAlt ?? "Partner logo", url: door.logoUrl, svg: door.logoSvg, to: PARTNER_OVERVIEW_PATH }}
      nav={nav}
      roleLabel={session.role === "admin" ? "Admin" : "Agent"}
    />
  );
}
