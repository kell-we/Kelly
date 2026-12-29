import { useEffect, useState, type MouseEvent } from "react";
import { Button } from "@shared/components";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/adminApi";
import type { Agent, Appeal, Conversation, ID, Partner, Product } from "@shared/types";
import { CountBadge } from "../components/CountBadge";
import { Modal } from "../components/Modal";
import { UserMenu } from "../components/UserMenu";
import { ToastHost, showToast } from "../components/Toasts";
import { HintHost } from "../components/Hint";
import { SearchBar } from "../components/SearchBar";
import { ShortcutsSheet } from "../components/ShortcutsSheet";
import { useCommands, useShortcuts } from "../lib/keys";
import { BASE_PATH, INBOX_PATH, me, OVERVIEW_PATH, SIGN_IN_PATH } from "../lib/me";
import { pageName, usePageTitle } from "../lib/title";
import { isAway, setAway } from "../lib/presence";
import { hasUnsaved, isActiveMember, setUnsaved, unsavedPage } from "../lib/settings";
import { leaderId } from "../lib/owners";
import { isShown, requestPath, toRow, type InboxRow } from "../lib/requests";
import { addRecent } from "../lib/search";
import { isRead, markRead, notificationsFor } from "../lib/notifications";
import { NotificationBell } from "../components/NotificationBell";
import { signOut, switchUser, type Session } from "../lib/session";
import { clearJustSignedIn, isJustSignedIn } from "../lib/welcome";
import { readSidebarCollapsed, saveSidebarCollapsed, SMALL_SCREEN } from "../lib/sidebar";
import { chevronsIcon, navIcons, type NavIcon } from "./navIcons";
import { appealsFor, assignOwners, useRequestsVersion, withLocal } from "../lib/store";
import { WorkButton } from "../components/WorkButton";
import { BrandMark } from "../components/BrandLogo";
import { brandOf } from "../lib/brand";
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
  /** Hidden from partners. */
  ecomdyOnly?: boolean;
  /** Except a partner's team leader, who does get it (Accounts). */
  partnerLeaders?: boolean;
  /** Its section in the sidebar. None: on its own at the top (Overview). */
  group?: "Work" | "Improve" | "Team";
  /** Stays at the bottom of the sidebar (Settings). */
  pinned?: boolean;
  /** Its count: what needs action here. `rows` = every request. */
  count?: { of: (row: InboxRow, c: Conversation) => boolean; words: string };
}

interface ShellProps {
  session: Session;
  nav: NavItem[];
}

/** What the counts are worked out from (the same rows as the lists, so the numbers always agree). */
interface CountData { conversations: Conversation[]; team: Agent[]; products: Product[]; partners: Partner[]; appeals: Map<ID, Appeal> }

/** Sign-out and Switch user go through the same "Leave without saving?" check as links. */
const SIGN_OUT = "sign-out";
const SWITCH = "switch:"; // + the person's id

/**
 * The admin shell: sidebar (logo, links, counts) + header bar (search, name with Sign out) + page.
 * Loads the admin style guide (theme.css).
 */
export function Shell({ session, nav }: ShellProps) {
  const { pathname } = useLocation();
  usePageTitle(pageName(pathname));
  const brand = brandOf(session);
  const navigate = useNavigate();
  /** null = still loading (grey placeholders), "failed" = no counts. */
  const [countData, setCountData] = useState<CountData | null | "failed">(null);
  const [, setMinute] = useState(0); // "late" follows the clock
  useEffect(() => {
    const t = window.setInterval(() => setMinute((n) => n + 1), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const [helpOpen, setHelpOpen] = useState(false);
  /** Where to go once "Leave without saving" is confirmed (Settings has unsaved changes). */
  const [pendingNav, setPendingNav] = useState<string | null>(null);
  /** The team: the user menu's email and the Switch user list. */
  const [team, setTeam] = useState<Agent[]>([]);
  // The requests, for the bell (worked out in lib/notifications: only your own).
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [, setReadTick] = useState(0); // re-render after "read" changes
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

  // Re-count whenever a request changes (Solve, a decision…), so the number always matches the Inbox.
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    assignOwners()
      .then(() => Promise.all([api.listConversations(me), api.listTeam(me), api.listProducts(), api.listPartners()]))
      .then(async ([raw, people, products, partners]) => {
        const appeals = await appealsFor(raw);
        if (!live) return;
        setConversations(raw);
        setCountData({ conversations: raw, team: people, products, partners, appeals });
      })
      // The counts are an extra: if they fail, they're hidden (a quiet re-count keeps the last ones).
      .catch(() => { if (live) setCountData((d) => d ?? "failed"); });
    return () => { live = false; };
  }, [version]);

  // The team, for the user menu.
  useEffect(() => {
    let live = true;
    api.listTeam(me).then((t) => { if (live) setTeam(t); }).catch(() => { /* the menu just shows no one to switch to */ });
    return () => { live = false; };
  }, [version]);

  // Worked out on every render, so an action (or its Undo) shows at once.
  const counted = countData && countData !== "failed" ? countData : null;
  const all = counted ? counted.conversations.map(withLocal).map((c) => ({ c, row: toRow(c, counted) })) : [];
  const countOf = (item: NavItem) => {
    if (!item.count || !counted) return null;
    const mine = all.filter(({ c, row }) => isShown(c) && !row.done && item.count!.of(row, c));
    const late = mine.filter(({ row }) => row.overdue).length;
    return { n: mine.length, text: `${mine.length} ${item.count.words}${late ? ` · ${late} late` : ""}` };
  };
  const roleOf = (id: ID, role: Session["role"] | undefined) => (session.company ? (leaderId(session.partnerId) === id ? "Partner team leader" : "Partner") : role === "admin" ? "Admin" : "Agent");
  const roleWord = roleOf(session.agentId, session.role);
  const notices = notificationsFor(me, conversations.map(withLocal), team);
  const self = team.find((a) => a.id === session.agentId);
  const switchable = team
    .filter((a) => a.id !== session.agentId && isActiveMember(a))
    .map((a) => ({ id: a.id, firstName: a.firstName, roleLabel: roleOf(a.id, a.role), away: isAway(a.id) }));

  // Ctrl+K searches the same live rows as the tables.
  const searchable = countData === "failed" ? "failed" : counted && all.filter(({ c }) => isShown(c))
    .map(({ c, row }) => ({ c, row, partner: session.company ? "" : counted.partners.find((p) => p.id === c.partnerId)?.name ?? "" }));

  /** Ctrl+K "Go to": asks first like the sidebar. */
  function goTo(to: string) {
    if (to !== pathname && hasUnsaved()) setPendingNav(to); else navigate(to);
  }

  // Single keys (optional extras): the open request's actions, and ? for the list of keys.
  const commands = useCommands();
  useShortcuts((e) => {
    if (e.key === "?") { e.preventDefault(); setHelpOpen(true); return; }
    const c = e.shiftKey ? undefined : commands.find((x) => x.key === e.key.toUpperCase());
    if (!c) return;
    e.preventDefault();
    if (c.off) showToast({ kind: "error", content: `${c.off}, then you can solve it.` }); else c.run();
  });

  /** Sidebar links ask first when Settings has unsaved changes. */
  function onNavClick(e: MouseEvent<HTMLAnchorElement>, to: string) {
    if (!hasUnsaved() || pathname === to) return;
    e.preventDefault();
    setPendingNav(to);
  }

  function doSignOut() {
    signOut();
    navigate(SIGN_IN_PATH, { replace: true });
  }

  function askSignOut() {
    if (hasUnsaved()) { setPendingNav(SIGN_OUT); return; }
    doSignOut();
  }

  /** Prototype: become a teammate, then start at their Inbox. */
  async function doSwitch(agentId: string) {
    const person = team.find((a) => a.id === agentId);
    if (!person) return;
    await switchUser(person);
    navigate(INBOX_PATH, { replace: true });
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
            Logo row: the company's logo and name (Ecomdy's for its staff), and the collapse button on its right (same height). Collapsed: only the logo's mark,
            with the button under it.
          */}
          <div className={s.logoRow}>
            <Link to={OVERVIEW_PATH} className={s.brand} aria-label={`${brand.name}: Overview`} onClick={(e) => onNavClick(e, OVERVIEW_PATH)}>
              <BrandMark brand={brand} />
              <span className={`${s.brandName} ${brand.kind === "partner" ? s.partnerName : ""} ${s.fade}`} aria-hidden="true" data-sidebar-clip>{brand.name}</span>
            </Link>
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
              {navGroups(nav).map((g) => (
                <div key={g.key} className={[s.navGroup, g.key === "pinned" && s.pinned].filter(Boolean).join(" ")}>
                  {g.label && <p id={`nav-${g.key}`} className={s.groupLabel}><span className={s.fade}>{g.label}</span></p>}
                  <ul className={s.navList} aria-labelledby={g.label ? `nav-${g.key}` : undefined}>
                    {g.items.map((item) => {
                      const active = item.match(pathname);
                      const count = countOf(item);
                      const badge = count && count.n > 0 ? count : null;
                      return (
                        <li key={item.to} className={s.navItem}>
                          <Link
                            to={item.to}
                            className={[s.navLink, active && s.active].filter(Boolean).join(" ")}
                            aria-current={active ? "page" : undefined}
                            onClick={(e) => onNavClick(e, item.to)}
                            data-nav={item.icon}
                            data-hint={collapsed ? `${item.label}${badge ? ` · ${badge.text}` : ""}` : undefined}
                            data-hint-side="right"
                          >
                            <span className={s.navIcon}>
                              {navIcons[item.icon]}
                              {/* Collapsed: the count sits on the icon (screen readers get the one in the label). */}
                              {badge && <CountBadge n={badge.n} className={s.iconCount} aria-hidden="true" />}
                            </span>
                            {/* Label + count: fade out before the sidebar narrows, clipped (never squashed) while it moves. */}
                            <span className={`${s.navText} ${s.fade}`} data-sidebar-clip>
                              <span className={s.navLabel}>{item.label}</span>{" "}
                              {badge && (
                                <CountBadge n={badge.n} className={s.navCount} data-hint={collapsed ? undefined : badge.text} data-hint-side="right" data-badge>
                                  <span aria-hidden="true">{badge.n}</span><span className="sr-only">{badge.text}</span>
                                </CountBadge>
                              )}
                              {item.count && countData === null && <span className={s.countLoading} aria-hidden="true" />}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
          </nav>
        </aside>

        <div className={s.main}>
          <header className={s.topbar}>
            <SearchBar entries={searchable} onOpen={(e) => { addRecent(me.agentId, e.row.id); goTo(requestPath(e.c)); }} onHelp={() => setHelpOpen(true)}
              pages={nav.map((item) => ({ label: item.label, icon: navIcons[item.icon], go: () => goTo(item.to) }))} />
            <div className={s.topRight}>
            <NotificationBell
              notices={notices}
              isRead={(key) => isRead(session.agentId, key)}
              onOpen={(n) => {
                markRead(session.agentId, [n.key]);
                setReadTick((t) => t + 1);
                const c = conversations.find((x) => x.id === n.requestId);
                navigate(c ? requestPath(c) : `${BASE_PATH}/requests/${n.requestId}`);
              }}
              onMarkAllRead={() => { markRead(session.agentId, notices.map((n) => n.key)); setReadTick((t) => t + 1); }}
            />
            <UserMenu
              name={session.firstName}
              role={session.company ?? `Ecomdy ${roleWord.toLowerCase()}`}
              email={self?.email}
              orgLine={`${session.company ?? "Ecomdy"} · ${roleWord}`}
              away={isAway(session.agentId)}
              onSetAway={(on) => setAway(session.agentId, on)}
              people={switchable}
              onSwitch={askSwitch}
              onSignOut={askSignOut}
            />
            </div>
          </header>
          {/* Every admin toast (components/Toasts): top right, newest on top, max 3. */}
          <ToastHost />
          <HintHost />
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
                <WorkButton onClick={() => setPendingNav(null)}>{chatbotUnsaved ? "Keep editing" : "Stay"}</WorkButton>
              </>
            }
          >
            <p>You changed some {chatbotUnsaved ? "chatbot " : ""}settings but didn't save them. If you {pendingNav === SIGN_OUT ? "sign out" : pendingNav?.startsWith(SWITCH) ? "switch user" : "leave"} now, those changes are lost.</p>
          </Modal>
          <ShortcutsSheet open={helpOpen} onClose={() => setHelpOpen(false)} />
        </div>
      </div>
    </div>
  );
}

/** Sidebar sections in order: on its own (Overview), Work, Improve, then what's pinned at the bottom. */
function navGroups(items: NavItem[]) {
  return [
    { key: "top", label: "", items: items.filter((i) => !i.group && !i.pinned) },
    { key: "work", label: "Work", items: items.filter((i) => i.group === "Work") },
    { key: "improve", label: "Improve", items: items.filter((i) => i.group === "Improve") },
    { key: "team", label: "Team", items: items.filter((i) => i.group === "Team") },
    { key: "pinned", label: "", items: items.filter((i) => i.pinned) },
  ].filter((g) => g.items.length > 0);
}
