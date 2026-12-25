import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Button } from "@shared/components";
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/adminApi";
import type { Agent, Conversation } from "@shared/types";
import { ChangePasswordModal } from "../components/ChangePasswordModal";
import { Modal } from "../components/Modal";
import { UserMenu } from "../components/UserMenu";
import { ToastHost } from "../components/Toasts";
import { InlineLogo } from "../components/InlineLogo";
import { me } from "../lib/me";
import { isAway, setAway } from "../lib/presence";
import { hasUnsaved, isActiveMember, setUnsaved, teamWithLocal, unsavedPage } from "../lib/settings";
import { inInbox, requestPath, requestStatus } from "../lib/requests";
import { isRead, markRead, notificationsFor } from "../lib/notifications";
import { NotificationBell } from "../components/NotificationBell";
import { signOut, switchUser, type Session } from "../lib/session";
import { clearJustSignedIn, isJustSignedIn } from "../lib/welcome";
import { readSidebarCollapsed, saveSidebarCollapsed, SMALL_SCREEN } from "../lib/sidebar";
import { chevronsIcon, navIcons, type NavIcon } from "./navIcons";
import { runAutoEscalation, useRequestsVersion, withLocal } from "../lib/store";
import "../theme.css";
import "../table.css";
import s from "./AdminLayout.module.css";

export interface NavItem {
  to: string;
  label: string;
  /** 20px outline icon (layout/navIcons). Alone when the sidebar is collapsed, with the label as a tooltip. */
  icon: NavIcon;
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
  /** Where this side's pages live (a prefix): "/admin" or "/admin/ecomdy". */
  base: string;
  /** This side's Inbox: "/admin/inbox" (partner; /admin is the sign-in page) or "/admin/ecomdy". */
  inbox: string;
  /**
   * Grey logo box until a real file is added. `brand` (Ecomdy side only, never partners: white label):
   * the logo mark + the name, linking to `to`. `to` (partner side): the logo box links to the Overview.
   * `svg` (partner side, optional): the partner's logo drawn inline (follows --color-main); collapsed, only its mark.
   */
  logo: { label: string; alt: string; url?: string; svg?: { full: string; mark: string }; to?: string; brand?: { mark: string; name: string; to: string } };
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
export function Shell({ session, base, inbox, logo, nav, roleLabel }: ShellProps) {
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
  // This side's requests, for the bell (worked out in lib/notifications: only your own, never the other side's).
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [, setReadTick] = useState(0); // re-render after "read" changes
  /** The signed-in person's organisation: the partner's name, or "Ecomdy" (Ecomdy's own door only). */
  const [orgName, setOrgName] = useState<string | null>(session.side === "ecomdy" ? "Ecomdy" : null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  /** Straight after a real sign-in (lib/welcome): the whole admin fades in once (250ms). Never on page moves. */
  const [fadeIn] = useState(isJustSignedIn);
  useEffect(() => { clearJustSignedIn(); }, []);
  /**
   * Collapsed sidebar: 72px, icons only. Starts collapsed below 1100px wide (lib/sidebar).
   * Read before the first paint, so a page load never animates.
   * The motion (labels fade, then width; width, then labels) is all CSS: AdminLayout.module.css.
   */
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed);
  /*
   * Sidebar tooltips show on hover only (and on keyboard focus). A link keeps focus after a click, and the sticky
   * sidebar stays under a still mouse while the page scrolls, so CSS alone could leave a tooltip up. They hide when
   * the page scrolls or the mouse leaves the sidebar, and come back on the next hover or Tab.
   */
  const [tipsOff, setTipsOff] = useState(false);
  useEffect(() => {
    const off = () => setTipsOff(true);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Tab") setTipsOff(false); };
    window.addEventListener("scroll", off, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("scroll", off); window.removeEventListener("keydown", onKey); };
  }, []);
  function toggleSidebar() {
    setCollapsed((c) => { saveSidebarCollapsed(!c); return !c; });
  }
  // Window resized across 1100px: collapse below it, back to the saved choice above it.
  useEffect(() => {
    const mq = window.matchMedia?.(SMALL_SCREEN);
    if (!mq) return;
    const onChange = () => setCollapsed(readSidebarCollapsed());
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Name and role come with the sign-in, so they show straight away.
  const isAdmin = session.role === "admin";
  const isInbox = (p: string) => p === inbox || p === `${inbox}/`;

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
        setConversations(all);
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
  const notices = notificationsFor(me, conversations, team);
  const self = team.find((a) => a.id === session.agentId);
  const switchable = team
    .filter((a) => a.id !== session.agentId && isActiveMember(a))
    .map((a) => ({ id: a.id, firstName: a.firstName, roleLabel: a.role === "admin" ? "Admin" : "Agent", away: isAway(a.id) }));

  // Search lives in the header but filters the Inbox (?q=…). Typing on another page opens the Inbox.
  const onInbox = isInbox(pathname);
  const query = onInbox ? params.get("q") ?? "" : "";
  // Ctrl+K (⌘K on a Mac) jumps to the search box from anywhere in the admin.
  const searchRef = useRef<HTMLInputElement>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const isMac = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || e.altKey || e.shiftKey || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  function search(value: string) {
    const next = onInbox ? new URLSearchParams(params) : new URLSearchParams();
    if (value) next.set("q", value); else next.delete("q");
    next.delete("page");
    const qs = next.toString();
    const to = `${inbox}${qs ? `?${qs}` : ""}`;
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
    navigate(inbox, { replace: true });
  }

  function askSwitch(agentId: string) {
    if (hasUnsaved()) { setPendingNav(SWITCH + agentId); return; }
    doSwitch(agentId);
  }

  // Chatbot knowledge → Chatbot settings asks "Discard your changes?" (Keep editing · Discard).
  const chatbotUnsaved = pendingNav !== null && unsavedPage() === "chatbot";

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
      <div className={[s.shell, collapsed && s.collapsed, fadeIn && s.signInFade].filter(Boolean).join(" ")}>
        <aside className={[s.sidebar, tipsOff && s.tipsOff].filter(Boolean).join(" ")}
          onMouseOver={(e) => { if ((e.target as HTMLElement).closest("li, [data-tip]")) setTipsOff(false); }}
          onMouseLeave={() => setTipsOff(true)}>
          {/*
            Logo row: the logo, and the collapse button on its right (same height). Collapsed: only the logo's mark,
            with the button under it (Ecomdy: the mark; partner: the box with its first letter).
          */}
          <div className={s.logoRow}>
          {logo.brand ? (
            <Link to={logo.brand.to} className={s.brand} aria-label={logo.brand.name} onClick={(e) => onNavClick(e, logo.brand!.to)}>
              <img className={s.brandMark} src={logo.brand.mark} alt="" />
              <span className={`${s.brandName} ${s.fade}`} aria-hidden="true" data-sidebar-clip>{logo.brand.name}</span>
            </Link>
          ) : logo.to ? (
            // Partner logo: goes to the Overview, like the Ecomdy brand.
            <Link to={logo.to} className={s.logoLink} aria-label={`${logo.alt}, go to Overview`} onClick={(e) => onNavClick(e, logo.to!)}>
              {logo.svg
                ? <SvgLogoBox svg={logo.svg} />
                : logo.url
                  ? <img className={s.logo} src={logo.url} alt="" />
                  : <LogoBox label={logo.label} />}
            </Link>
          ) : logo.url
            ? <img className={s.logo} src={logo.url} alt={logo.alt} />
            : <div role="img" aria-label={logo.alt}><LogoBox label={logo.label} /></div>}
            {/* The only collapse button. Chevrons point left when open, right when collapsed. Tooltip on hover / focus. */}
            <div className={s.collapseWrap} data-tip>
              <button
                type="button"
                className={s.collapseBtn}
                aria-expanded={!collapsed}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                onClick={toggleSidebar}
              >
                <span className={`${s.navIcon} ${s.chevron}`}>{chevronsIcon}</span>
              </button>
              <span className={s.collapseTip} aria-hidden="true">{collapsed ? "Expand sidebar" : "Collapse sidebar"}</span>
            </div>
          </div>
          <nav aria-label="Admin" className={s.nav}>
            <ul className={s.navList}>
              {/* Agents don't change Settings, so they don't see it. */}
              {nav.filter((item) => isAdmin || !item.adminsOnly).map((item) => {
                const active = item.match(pathname);
                const isInboxItem = item.to === inbox;
                const count = isInboxItem ? (typeof openCount === "number" ? openCount : 0) : linkCounts[item.to] ?? 0;
                return (
                  <li key={item.to} className={s.navItem}>
                    <Link
                      to={item.to}
                      className={[s.navLink, active && s.active].filter(Boolean).join(" ")}
                      aria-current={active ? "page" : undefined}
                      onClick={(e) => onNavClick(e, item.to)}
                    >
                      <span className={s.navIcon}>
                        {navIcons[item.icon]}
                        {/* Collapsed: the count becomes a dot on the icon (the number stays for screen readers). */}
                        {count > 0 && <span className={s.dot} aria-hidden="true" />}
                      </span>
                      {/* Label + count: fade out before the sidebar narrows, clipped (never squashed) while it moves. */}
                      <span className={`${s.navText} ${s.fade}`} data-sidebar-clip>
                      <span className={s.navLabel}>{item.label}</span>{" "}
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
                      </span>
                    </Link>
                    <span className={s.tip} aria-hidden="true">{item.label}</span>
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
                ref={searchRef}
                id="admin-search"
                type="search"
                className={s.searchInput}
                // Short at rest; once focused, what you can search by.
                placeholder={searchFocused ? "Search by email, #id or words" : "Search requests…"}
                aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
                value={query}
                onChange={(e) => search(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
              />
              {/* Keyboard hint. Hidden while there's text in the box. */}
              {!query && <kbd className={s.searchKbd} data-kbd-hint aria-hidden="true">{isMac ? "⌘ K" : "Ctrl K"}</kbd>}
            </form>
            <div className={s.topRight}>
            <NotificationBell
              notices={notices}
              isRead={(key) => isRead(session.agentId, key)}
              onOpen={(n) => {
                markRead(session.agentId, [n.key]);
                setReadTick((t) => t + 1);
                const c = conversations.find((x) => x.id === n.requestId);
                navigate(c ? requestPath(me, c) : `${base}/requests/${n.requestId}`);
              }}
              onMarkAllRead={() => { markRead(session.agentId, notices.map((n) => n.key)); setReadTick((t) => t + 1); }}
            />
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
            </div>
          </header>
          {/* Every admin toast (components/Toasts): top right, newest on top, max 3. */}
          <ToastHost />
          <div className={s.page}>
            {/* A new route: each page plays its own entrance (lib/motion useEntrance). The sidebar and top bar stay put. */}
            <div key={pathname}>
              <Outlet />
            </div>
          </div>
          <Modal
            open={pendingNav !== null}
            title={chatbotUnsaved ? "Discard your changes?" : "Leave without saving?"}
            onClose={() => setPendingNav(null)}
            actions={
              <>
                <Button variant="secondary" onClick={leave}>{chatbotUnsaved ? "Discard" : "Leave without saving"}</Button>
                <Button onClick={() => setPendingNav(null)}>{chatbotUnsaved ? "Keep editing" : "Stay"}</Button>
              </>
            }
          >
            <p>You changed some {chatbotUnsaved ? "chatbot " : ""}settings but didn't save them. If you {pendingNav === SIGN_OUT ? "sign out" : pendingNav?.startsWith(SWITCH) ? "switch user" : "leave"} now, those changes are lost.</p>
          </Modal>
          <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
        </div>
      </div>
    </div>
  );
}

/** Partner's logo (inline SVG) in the logo box: the full logo when open; collapsed, it fades to the mark alone. */
function SvgLogoBox({ svg }: { svg: { full: string; mark: string } }) {
  return (
    <span className={`${s.logo} ${s.logoSvg}`} aria-hidden="true">
      <InlineLogo svg={svg.full} className={`${s.logoFull} ${s.fade}`} />
      <InlineLogo svg={svg.mark} className={`${s.logoSvgMark} ${s.fadeIn}`} />
    </span>
  );
}

/** Partner's grey logo box (until a real file is added). Collapsed, only its first letter shows. */
function LogoBox({ label }: { label: string }) {
  return (
    <span className={s.logo} aria-hidden="true">
      <span className={`${s.logoText} ${s.fade}`} data-sidebar-clip>{label}</span>
      <span className={`${s.logoMark} ${s.fadeIn}`}>{label.charAt(0)}</span>
    </span>
  );
}
