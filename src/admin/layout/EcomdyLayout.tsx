import { Navigate, useLocation } from "react-router-dom";
import { BASE_PATH as B, INBOX_PATH, me, OVERVIEW_PATH } from "../lib/me";
import { inInbox, inTab, isAppeal } from "../lib/requests";
import { isTeamLeader } from "../lib/owners";
import { signInPathFor, useSession } from "../lib/session";
import { Shell, type NavItem } from "./Shell";

const under = (path: string) => (p: string) => p === path || p.startsWith(`${path}/`);

/** The sidebar, for both types of account. `ecomdyOnly`: partners don't get it (routes.tsx blocks the address too). `partnerLeaders`: except a partner's team leader. */
const nav: NavItem[] = [
  // Overview first: signing in lands here (the Inbox keeps its address).
  // "All requests" (the list its numbers open) belongs to it.
  { to: OVERVIEW_PATH, label: "Overview", icon: "overview", match: (p) => under(OVERVIEW_PATH)(p) || /\/requests\/?$/.test(p) },
  // Inbox stays active on request detail, which belongs to it. Count: your open ones (= the Mine tab; every request has an owner).
  { to: INBOX_PATH, label: "Inbox", icon: "inbox", match: (p) => p === B || p === `${B}/` || p.startsWith(`${B}/requests/`) && p !== `${B}/requests/`, group: "Work",
    count: { of: (r, c) => inInbox(c) && inTab(r, "mine", me.agentId), words: "open for you" } },
  // Count: appeals still waiting for a decision (the Appeals page's "To decide" tab).
  { to: `${B}/appeals`, label: "Appeals", icon: "appeals", match: under(`${B}/appeals`),
    group: "Work", count: { of: (_, c) => isAppeal(c) && c.handledBy === me.side, words: "to decide" } },
  { to: `${B}/common-issues`, label: "Common issues", icon: "commonIssues", match: under(`${B}/common-issues`), group: "Improve", ecomdyOnly: true },
  { to: `${B}/library`, label: "Chatbot knowledge", icon: "library", match: under(`${B}/library`), group: "Improve" },
  { to: `${B}/accounts`, label: "Accounts", icon: "accounts", match: under(`${B}/accounts`), group: "Team", ecomdyOnly: true, adminsOnly: true, partnerLeaders: true },
  { to: `${B}/settings`, label: "Settings", icon: "settings", match: under(`${B}/settings`), pinned: true, ecomdyOnly: true, adminsOnly: true },
];

/** Every admin page. Signed out → the sign-in page (/admin), which comes back here after signing in. */
export function EcomdyLayout() {
  const session = useSession();
  const { pathname, search } = useLocation();
  if (!session) return <Navigate to={signInPathFor(pathname, search)} replace />;
  return <Shell key={session.agentId} session={session}
    nav={nav.filter((i) => (i.partnerLeaders && session.partnerId ? isTeamLeader(me) : (!i.ecomdyOnly || !session.partnerId) && (!i.adminsOnly || session.role === "admin")))} />;
}
