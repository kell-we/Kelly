import { useEffect, useState, type MouseEvent } from "react";
import { Button } from "@shared/components";
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "@shared/api";
import type { Agent, Conversation } from "@shared/types";
import { ChangePasswordModal } from "../components/ChangePasswordModal";
import { Modal } from "../components/Modal";
import { UserMenu } from "../components/UserMenu";
import { me } from "../lib/me";
import { isAway, setAway } from "../lib/presence";
import { hasUnsaved, isActiveMember, setUnsaved, teamWithLocal } from "../lib/settings";
import { inInbox, requestStatus } from "../lib/requests";
import { signOut, switchUser, type Session } from "../lib/session";
import { clearJustSignedIn, isJustSignedIn } from "../lib/welcome";
import { runAutoEscalation, useRequestsVersion, withLocal } from "../lib/store";
import "../theme.css";
import s from "./AdminLayout.module.css";

export interface NavItem {
  to: string;
  label: string;
  /** Is this link the current page? (Inbox also covers its request pages.) */
  match: (pathname: string) => boolean;
  /** Hidden from Agents (e.g. Settings). */
  adminsOnly?: boolean;
  /** A count next to the link (besides the Inbox's own), e.g. Ecomdy's open escalated requests. */
  count?: (conversations: Conversation[]) => number;
  /** What the count means, for its tooltip and screen readers. Default "not solved yet". */
  countLabel?: string;
}

interface ShellProps {
  session: Session;
  /** Where this side's admin lives: "/admin" or "/admin/ecomdy". Its Inbox is here. */
  base: string;
  /**
   * Grey logo box until a real file is added. `brand` (Ecomdy side only, never partners: white label):
   * the logo mark + the name, linking to `to`. `to` (partner side): the logo box links to the Overview.
   */
  logo: { label: string; alt: string; url?: string; to?: string; brand?: { mark: string; name: string; to: string } };
  nav: NavItem[];
  /** Under the name in the header, e.g. "Admin" or "Ecomdy admin". */
  roleLabel: string;
}

/** Sign-out and Switch user go through the same "Leave without saving?" check as links. */
const SIGN_OUT = "sign-out";
const SWITCH = "switch:"; // + the person's id

/**
 * The admin shell both sides share: sidebar (logo, links, Inbox count) + header bar (search, name with
 * Sign out) + page. Loads the admin style guide (theme.css). Each side's layout passes its own logo and links.
 */
export function Shell({ session, base, logo, nav, roleLabel }: ShellProps) {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  /** null = still loading (grey placeholder), "failed" = hide it. */
  const [openCount, setOpenCount] = useState<number | null | "failed">(null);
  /** Counts for other links (NavItem.count), by link. */
  const [linkCounts, setLinkCounts] = useState<Record<string, number>>({});
  /** Where to go once "Leave without saving" is confirmed (Settings has unsaved changes). */
  const [pendingNav, setPendingNav] = useState<string | null>(null);
  /** This side's team: the user menu's email and the Switch user list. */
  const [team, setTeam] = useState<Agent[]>([]);
  /** The signed-in person's organisation: the partner's name, or "Ecomdy" (Ecomdy's own door only). */
  const [orgName, setOrgName] = useState<string | null>(session.side === "ecomdy" ? "Ecomdy" : null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  /** Straight after a real sign-in (lib/welcome): the whole admin fades in once (250ms). Never on page moves. */
  const [fadeIn] = useState(isJustSignedIn);
  useEffect(() => { clearJustSignedIn(); }, []);

  // Name and role come with the sign-in, so they show straight away.
  const isAdmin = session.role === "admin";
  const isInbox = (p: string) => p === base || p === `${base}/`;

  // Re-count whenever a request changes (Solve, a decision, auto-escalation…), so the number always matches the Inbox.
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    runAutoEscalation()
      .then(() => api.listConversations(me))
      .then((conversations) => {
        if (!live) return;
        // Requests in this side's Inbox that aren't solved yet (= All minus Solved). Ecomdy: its own customers only.
        const notSolved = conversations.map(withLocal).filter((c) => inInbox(me, c) && requestStatus(c) !== "solved");
        setOpenCount(notSolved.length);
        const all = conversations.map(withLocal);
        setLinkCounts(Object.fromEntries(nav.flatMap((item) => (item.count ? [[item.to, item.count(all)]] : []))));
      })
      // The count is an extra: if it fails, it's hidden (a quiet re-count keeps the last number).
      .catch(() => { if (live) setOpenCount((n) => (typeof n === "number" ? n : "failed")); });
    return () => { live = false; };
  }, [version, nav]);

  // The team for the user menu: same side only (a partner's own people, or Ecomdy staff). Never the other side.
  useEffect(() => {
    let live = true;
    api.listTeam(me).then((t) => { if (live) setTeam(teamWithLocal(t, me)); }).catch(() => { /* the menu just shows no one to switch to */ });
    return () => { live = false; };
  }, [version]);

  // Partner side: the partner's own name (white label: never Ecomdy's).
  useEffect(() => {
    if (session.side !== "partner") return;
    let live = true;
    const partnerId = session.partnerId;
    api.listPartners().then((ps) => { if (live) setOrgName(ps.find((p) => p.id === partnerId)?.name ?? null); }).catch(() => { /* falls back to the role */ });
    return () => { live = false; };
  }, [session]);
  const roleWord = session.role === "admin" ? "Admin" : "Agent";
  const self = team.find((a) => a.id === session.agentId);
  const switchable = team
    .filter((a) => a.id !== session.agentId && isActiveMember(a))
    .map((a) => ({ id: a.id, firstName: a.firstName, roleLabel: a.role === "admin" ? "Admin" : "Agent", away: isAway(a.id) }));

  // Search lives in the header but filters the Inbox (?q=…). Typing on another page opens the Inbox.
  const onInbox = isInbox(pathname);
  const query = onInbox ? params.get("q") ?? "" : "";
  function search(value: string) {
    const next = onInbox ? new URLSearchParams(params) : new URLSearchParams();
    if (value) next.set("q", value); else next.delete("q");
    next.delete("page");
    const qs = next.toString();
    const to = `${base}${qs ? `?${qs}` : ""}`;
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

  /** Prototype: become a teammate on this side, then start at their Inbox. */
  function doSwitch(agentId: string) {
    const person = team.find((a) => a.id === agentId);
    if (!person) return;
    switchUser(person);
    navigate(base, { replace: true });
  }

  function askSwitch(agentId: string) {
    if (hasUnsaved()) { setPendingNav(SWITCH + agentId); return; }
    doSwitch(agentId);
  }

  function leave() {
    const to = pendingNav;
    setPendingNav(null);
    setUnsaved(false);
    if (to === SIGN_OUT) doSignOut();
    else if (to?.startsWith(SWITCH)) doSwitch(to.slice(SWITCH.length));
    else if (to) navigate(to);
  }

  return (
    <div className="admin-theme">
      <div className={`${s.shell} ${fadeIn ? s.signInFade : ""}`}>
        <aside className={s.sidebar}>
          {logo.brand ? (
            <Link to={logo.brand.to} className={s.brand} aria-label={logo.brand.name} onClick={(e) => onNavClick(e, logo.brand!.to)}>
              <img className={s.brandMark} src={logo.brand.mark} alt="" />
              <span className={s.brandName} aria-hidden="true">{logo.brand.name}</span>
            </Link>
          ) : logo.to ? (
            // Partner logo: goes to the Overview, like the Ecomdy brand.
            <Link to={logo.to} className={s.logoLink} aria-label={`${logo.alt}, go to Overview`} onClick={(e) => onNavClick(e, logo.to!)}>
              {logo.url
                ? <img className={s.logo} src={logo.url} alt="" />
                : <span className={s.logo} aria-hidden="true">{logo.label}</span>}
            </Link>
          ) : logo.url
            ? <img className={s.logo} src={logo.url} alt={logo.alt} />
            : <div className={s.logo} role="img" aria-label={logo.alt}>{logo.label}</div>}
          <nav aria-label="Admin">
            <ul className={s.navList}>
              {/* Agents don't change Settings, so they don't see it. */}
              {nav.filter((item) => isAdmin || !item.adminsOnly).map((item) => {
                const active = item.match(pathname);
                const isInboxItem = item.to === base;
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
                      {!isInboxItem && item.to in linkCounts && (
                        <span className={s.navCount} title={item.countLabel ? item.countLabel.charAt(0).toUpperCase() + item.countLabel.slice(1) : "Not solved yet"}>
                          {linkCounts[item.to]}<span className="sr-only"> {item.countLabel ?? "not solved yet"}</span>
                        </span>
                      )}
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
              <svg className={s.searchIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
              </svg>
              <input
                id="admin-search"
                type="search"
                className={s.searchInput}
                placeholder="Search requests by email, #id or words"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </form>
            <UserMenu
              name={session.firstName}
              role={roleLabel}
              email={self?.email}
              orgLine={orgName ? `${orgName} · ${roleWord}` : undefined}
              away={isAway(session.agentId)}
              onSetAway={(on) => setAway(session.agentId, on)}
              // Ecomdy staff sign in with their Lark account, so only partners change a password here.
              onChangePassword={session.side === "partner" ? () => setPasswordOpen(true) : undefined}
              people={switchable}
              onSwitch={askSwitch}
              onSignOut={askSignOut}
            />
          </header>
          <div className={s.page}>
            {/* A new route fades in and moves up 6px (theme.css .motion-page). The sidebar and top bar stay put. */}
            <div key={pathname} className="motion-page">
              <Outlet />
            </div>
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
            <p>You changed some settings but didn't save them. If you {pendingNav === SIGN_OUT ? "sign out" : pendingNav?.startsWith(SWITCH) ? "switch user" : "leave"} now, those changes are lost.</p>
          </Modal>
          <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
        </div>
      </div>
    </div>
  );
}
