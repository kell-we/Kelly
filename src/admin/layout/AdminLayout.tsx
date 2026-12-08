import { useEffect, useState, type MouseEvent } from "react";
import { Button } from "@shared/components";
import { Link, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "@shared/api";
import { Modal } from "../components/Modal";
import { UserMenu } from "../components/UserMenu";
import { me } from "../lib/me";
import { hasUnsaved, setUnsaved } from "../lib/settings";
import { isShownTo, requestStatus } from "../lib/requests";
import { defaultPartnerDoor, ECOMDY_HOME_PATH, partnerDoors, signOut, useSession, type Session } from "../lib/session";
import { runAutoEscalation, useRequestsVersion, withLocal } from "../lib/store";
import "../theme.css";
import s from "./AdminLayout.module.css";

const isInbox = (p: string) => p === "/admin" || p === "/admin/";

const nav = [
  // Inbox stays active on request detail, which belongs to it.
  { to: "/admin", label: "Inbox", match: (p: string) => isInbox(p) || p.startsWith("/admin/requests") },
  { to: "/admin/library", label: "Answer library", match: (p: string) => p.startsWith("/admin/library") },
  { to: "/admin/settings", label: "Settings", match: (p: string) => p.startsWith("/admin/settings"), adminsOnly: true },
];

/** Sign-out goes through the same "Leave without saving?" check as links. */
const SIGN_OUT = "sign-out";

/**
 * Partner admin shell: sidebar + header bar + page. Loads the admin style guide (theme.css).
 * White label: the partner's own logo goes in the box. Never show "Ecomdy" as a brand here.
 * Signed out → the partner login. Ecomdy staff → their own Inbox.
 */
export function AdminLayout() {
  const session = useSession();
  if (!session) return <Navigate to={defaultPartnerDoor.loginPath} replace />;
  if (session.side === "ecomdy") return <Navigate to={ECOMDY_HOME_PATH} replace />;
  // A new person starts a fresh shell (count, menus), so nothing from the last person stays on screen.
  return <PartnerShell key={session.agentId} session={session} />;
}

function PartnerShell({ session }: { session: Extract<Session, { side: "partner" }> }) {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  /** null = still loading (grey placeholder), "failed" = hide it. */
  const [openCount, setOpenCount] = useState<number | null | "failed">(null);
  /** Where to go once "Leave without saving" is confirmed (Settings has unsaved changes). */
  const [pendingNav, setPendingNav] = useState<string | null>(null);

  // Name and role come with the sign-in, so they show straight away.
  const isAdmin = session.role === "admin";
  const door = partnerDoors[session.door] ?? defaultPartnerDoor;

  // Re-count whenever a request changes (Solve, a decision, auto-escalation…), so the number always matches the Inbox.
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    runAutoEscalation()
      .then(() => api.listConversations(me))
      .then((conversations) => {
        if (!live) return;
        // Requests this team can see that aren't solved yet (= All minus Solved).
        const notSolved = conversations.map(withLocal).filter((c) => isShownTo(me, c) && requestStatus(c) !== "solved");
        setOpenCount(notSolved.length);
      })
      // The count is an extra: if it fails, it's hidden (a quiet re-count keeps the last number).
      .catch(() => { if (live) setOpenCount((n) => (typeof n === "number" ? n : "failed")); });
    return () => { live = false; };
  }, [version]);

  // Search lives in the header but filters the Inbox (?q=…). Typing on another page opens the Inbox.
  const onInbox = isInbox(pathname);
  const query = onInbox ? params.get("q") ?? "" : "";
  function search(value: string) {
    const next = onInbox ? new URLSearchParams(params) : new URLSearchParams();
    if (value) next.set("q", value); else next.delete("q");
    next.delete("page");
    const qs = next.toString();
    const to = `/admin${qs ? `?${qs}` : ""}`;
    if (!onInbox && hasUnsaved()) { setPendingNav(to); return; }
    navigate(to, { replace: onInbox });
  }

  /** Sidebar links ask first when Settings has unsaved changes. */
  function onNavClick(e: MouseEvent<HTMLAnchorElement>, to: string) {
    if (!hasUnsaved() || pathname === to) return;
    e.preventDefault();
    setPendingNav(to);
  }

  function doSignOut() {
    const to = signOut();
    navigate(to, { replace: true });
  }

  function askSignOut() {
    if (hasUnsaved()) { setPendingNav(SIGN_OUT); return; }
    doSignOut();
  }

  function leave() {
    const to = pendingNav;
    setPendingNav(null);
    setUnsaved(false);
    if (to === SIGN_OUT) doSignOut();
    else if (to) navigate(to);
  }

  return (
    <div className="admin-theme">
      <div className={s.shell}>
        <aside className={s.sidebar}>
          {door.logoUrl
            ? <img className={s.logo} src={door.logoUrl} alt="Partner logo" />
            : <div className={s.logo} role="img" aria-label="Partner logo">{door.logoLabel}</div>}
          <nav aria-label="Admin">
            <ul className={s.navList}>
              {/* Agents don't change Settings, so they don't see it. */}
              {nav.filter((item) => isAdmin || !item.adminsOnly).map((item) => {
                const active = item.match(pathname);
                const isInboxItem = item.to === "/admin";
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className={[s.navLink, active && s.active].filter(Boolean).join(" ")}
                      aria-current={active ? "page" : undefined}
                      onClick={(e) => onNavClick(e, item.to)}
                    >
                      {item.label}
                      {isInboxItem && typeof openCount === "number" && (
                        <span className={s.navCount} title="Not solved yet">
                          {openCount}<span className="sr-only"> not solved yet</span>
                        </span>
                      )}
                      {isInboxItem && openCount === null && <span className={s.countLoading} aria-hidden="true" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        <div className={s.main}>
          <header className={s.topbar}>
            <form role="search" className={s.search} onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="admin-search" className="sr-only">Search requests</label>
              <span className={s.searchIcon} aria-hidden="true">⌕</span>
              <input
                id="admin-search"
                type="search"
                className={s.searchInput}
                placeholder="Search requests by email, #id or words"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </form>
            <UserMenu name={session.firstName} role={isAdmin ? "Admin" : "Agent"} onSignOut={askSignOut} />
          </header>
          <div className={s.page}>
            <Outlet />
          </div>
          <Modal
            open={pendingNav !== null}
            title="Leave without saving?"
            onClose={() => setPendingNav(null)}
            actions={
              <>
                <Button variant="secondary" onClick={leave}>Leave without saving</Button>
                <Button onClick={() => setPendingNav(null)}>Stay</Button>
              </>
            }
          >
            <p>You changed some settings but didn't save them. If you {pendingNav === SIGN_OUT ? "sign out" : "leave"} now, those changes are lost.</p>
          </Modal>
        </div>
      </div>
    </div>
  );
}
