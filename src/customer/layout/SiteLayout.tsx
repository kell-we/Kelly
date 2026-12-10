import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { Link, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { ChatProvider, useChat } from "../chat/ChatContext";
import { ArrowUpRightIcon, ChevronRightIcon, LockIcon, TopicIcon } from "../components/Icons";
import { api } from "../../shared/api";
import type { HelpService } from "../../shared/types";
import { useIntro } from "../lib/intro";
import { BotAvatar } from "../components/BotAvatar";
import logo from "../assets/ecomdy-media-logo.svg";
import { prefetchArticleFromLink } from "../lib/articleData";
import s from "./SiteLayout.module.css";
import { SITE_NAME } from "../brand";

/** Help center website (HiDY, see brand.ts) frame: skip link, top nav, page, chat launcher (D1–D5). */
export function SiteLayout() {
  // Load an article as soon as its link is hovered / focused / pressed, so opening it has no loading lag.
  useEffect(() => {
    const onIntent = (e: Event) => prefetchArticleFromLink(e.target);
    const kinds = ["pointerover", "focusin", "pointerdown"] as const;
    kinds.forEach((k) => document.addEventListener(k, onIntent, { passive: true }));
    return () => kinds.forEach((k) => document.removeEventListener(k, onIntent));
  }, []);
  return (
    <ChatProvider>
      <div className={s.site}>
      <ScrollToTop />
      <a href="#main" className={s.skip}>Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1} className={s.main}>
        <Outlet />
      </main>
      <Footer />
      <Launcher />
      </div>
    </ChatProvider>
  );
}

/** Fired by the help home once its sections have loaded (see HelpHome). */
export const HOME_READY = "sc:home-ready";
let homeIsReady = false;
if (typeof window !== "undefined") {
  window.addEventListener(HOME_READY, () => { homeIsReady = true; });
}
/**
 * Link state for "back to the help home" links (breadcrumb "Help", "‹ Help"): they return to the spot you
 * left on the home page, like the browser's Back button. Usage: <Link to="/help" state={BACK_TO_HOME}>.
 */
export const BACK_TO_HOME = { backToHome: true } as const;

/** Where the help home was scrolled to, kept while you visit other pages. Kept in sessionStorage (this tab
 *  only), so it also survives a reload of the article page, or the dev server reloading the code. */
const HOME_Y_KEY = "sc:home-scroll-y";
let homeScrollY = Number(sessionStorage.getItem(HOME_Y_KEY)) || 0;
const saveHomeY = (y: number) => {
  homeScrollY = y;
  try { sessionStorage.setItem(HOME_Y_KEY, String(Math.round(y))); } catch { /* storage full or blocked: memory only */ }
};
/** The first page of this load: a refresh counts as "POP" for the router, but must still start at the top. */
let firstPage = true;
const isHome = (path: string) => /^\/help\/?$/.test(path);

/**
 * Every new page starts at the top, including when you go Back and then open a page again.
 * (BrowserRouter keeps the window's scroll position between pages by default.)
 * Exception: going Back/Forward to the help home, or using a "back to the home" link (breadcrumb "Help"),
 * returns to where you left it. The logo and nav links still open the home at the top.
 * Not when only the search words (?q=) change, and not for links to a section (#topics): the page scrolls there.
 */
function ScrollToTop() {
  const { pathname, hash, state } = useLocation();
  const navType = useNavigationType(); // "POP" = Back/Forward
  // (The "back to home" mark stays in the browser's history entry, so it's ignored on the first page too.)
  const backToHome = !firstPage && (navType === "POP" || (state as { backToHome?: boolean } | null)?.backToHome === true);
  useEffect(() => { firstPage = false; }, []);
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  }, []);

  // While on the home page, keep note of how far down it is.
  useEffect(() => {
    if (!isHome(pathname)) { homeIsReady = false; return; }
    // Check the live address: the reset to the top on the next page must not overwrite the saved spot.
    const save = () => { if (isHome(window.location.pathname)) saveHomeY(window.scrollY); };
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [pathname]);

  useLayoutEffect(() => {
    if (hash) return;
    if (isHome(pathname) && backToHome && homeScrollY > 0) {
      // The home sections load a moment later and the page grows. Wait for the home page's "ready" signal
      // (HOME_READY), then put the page back on the saved spot. Give up after 5 s, or if the visitor scrolls first.
      const target = homeScrollY;
      let frame = 0, done = false;
      const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
      const cleanup = () => {
        done = true;
        cancelAnimationFrame(frame); clearTimeout(timer);
        window.removeEventListener(HOME_READY, onReady);
        events.forEach((e) => window.removeEventListener(e, cleanup));
      };
      const onReady = () => {
        // Two frames: let the loaded sections lay out first.
        frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { if (!done) window.scrollTo(0, target); cleanup(); }); });
      };
      const timer = window.setTimeout(cleanup, 5000);
      window.addEventListener(HOME_READY, onReady);
      events.forEach((e) => window.addEventListener(e, cleanup, { passive: true }));
      window.scrollTo(0, target); // as close as the page allows while it's still loading
      if (homeIsReady) onReady(); // already loaded (e.g. data was instant)
      return cleanup;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash, backToHome]);
  return null;
}

/** "Team login": the admin view's sign-in, built by Bel (src/admin, /admin/ecomdy-login, on her branch
 *  bel/inbox until it's merged). This website is Ecomdy-branded, so it opens Ecomdy's door; partners sign in
 *  through their own door (/admin/login). TO CONFIRM with Bel. */
const TEAM_LOGIN = "/admin/ecomdy-login";

function Header() {
  // First visit only: the header slides down into place (see lib/intro).
  const intro = useIntro();
  const chat = useChat();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMenuOpen(false), [location]);
  // On the help home the header sits on the page's tint (Figma v4 D1).
  const onHome = /^\/help\/?$/.test(location.pathname);
  // Sticky header: switch to white + bottom line once the page has scrolled.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Help topics for the "Topics" dropdown. If they can't load, the dropdown still offers "All topics".
  const [topics, setTopics] = useState<HelpService[]>([]);
  useEffect(() => {
    let live = true;
    api.listHelpServices().then((all) => { if (live) setTopics(all.filter((sv) => sv.group === "help")); }, () => {});
    return () => { live = false; };
  }, []);

  // Same order as the home page: FAQ (in the hero), How it works, Topics, New to Ecomdy.
  // "New to Ecomdy" = the home page's "Just getting started?" section (its own link goes on to all the guides).
  const links = (dropdown: boolean) => (
    <>
      <Link to="/help#popular">FAQ</Link>
      <Link to="/help#how-it-works">How it works</Link>
      {dropdown ? <TopicsMenu topics={topics} /> : (
        <>
          <Link to="/help#topics">Topics</Link>
          {topics.map((sv) => (
            <Link key={sv.id} to={`/help/services/${sv.slug}`} className={s.mobileSub}>
              <TopicIcon slug={sv.slug} size={16} /> {sv.name}
            </Link>
          ))}
        </>
      )}
      <Link to="/help#new-here">New to Ecomdy</Link>
    </>
  );

  return (
    <header className={[s.header, onHome && s.headerTint, scrolled && s.headerScrolled, intro === "wait" && s.introWaitHeader, intro === "play" && s.introHeader].filter(Boolean).join(" ")}>
      <div className={s.bar}>
        <Link to="/help" className={s.brand} aria-label={`${SITE_NAME}, Ecomdy Media Support Center home`}>
          {/* Ecomdy Media logo with "Support Center" small underneath | the help center's name (brand.ts) */}
          <span className={s.logoStack}>
            <img src={logo} alt="" className={s.logo} />
            <span className={s.siteSub}>Support Center</span>
          </span>
          <span className={s.divider} aria-hidden="true" />
          <span className={s.siteName}>{SITE_NAME}</span>
        </Link>
        <nav aria-label="Main" className={s.nav}>
          {links(true)}
          {/* Sign-in is for the support team only (Lark → admin view). Customers never sign in: replies reach
              them in the chat, and by email if they've left. So it's a quiet grey link after a divider, not a
              button: present for staff, out of the way for customers. Chat = the floating launcher. */}
          <Link to={TEAM_LOGIN} className={s.teamLink}><LockIcon size={15} /> Team login</Link>
        </nav>
        <button
          type="button"
          className={s.menuButton}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? "×" : "☰"}
        </button>
      </div>
      {menuOpen && (
        <nav id="mobile-menu" aria-label="Main" className={s.mobileMenu}>
          {links(false)}
          <Link to={TEAM_LOGIN}>Team login</Link>
          <button type="button" onClick={() => { setMenuOpen(false); chat.open(); }}>Chat with us</button>
        </nav>
      )}
    </header>
  );
}

/**
 * "Topics" in the top nav: a short dropdown, each help topic (icon + name), then "All articles". Opens on hover (closes a moment after the pointer leaves, so it
 * survives crossing the gap) and on click/Enter/Space/↓. Esc closes and returns focus to "Topics"; clicking
 * elsewhere, tabbing out or opening a page closes it. ↑/↓ move between the links.
 */
function TopicsMenu({ topics }: { topics: HelpService[] }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef(0);
  const location = useLocation();
  useEffect(() => setOpen(false), [location]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const items = () => [...(wrap.current?.querySelectorAll<HTMLAnchorElement>("[data-menu-item]") ?? [])];
  // A click soon after the pointer opened it (most mouse users click as well as hover) keeps it open, not toggle shut.
  const hoverOpenedAt = useRef(0);
  const show = () => { clearTimeout(closeTimer.current); if (!open) hoverOpenedAt.current = performance.now(); setOpen(true); };
  const hideSoon = () => { clearTimeout(closeTimer.current); closeTimer.current = window.setTimeout(() => setOpen(false), 160); };

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); button.current?.focus(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (!open) { setOpen(true); requestAnimationFrame(() => items()[0]?.focus()); return; }
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLAnchorElement);
    const next = e.key === "ArrowDown" ? (i + 1) % list.length : (i <= 0 ? list.length - 1 : i - 1);
    list[next]?.focus();
  };

  return (
    <div ref={wrap} className={s.navMenu} onPointerEnter={(e) => { if (e.pointerType === "mouse") show(); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") hideSoon(); }} onKeyDown={onKey}
      onBlur={(e) => { if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button ref={button} type="button" className={s.navMenuButton} aria-expanded={open} aria-controls="topics-menu"
        onClick={() => { if (open && performance.now() - hoverOpenedAt.current < 600) return; setOpen((o) => !o); }}>
        Topics <ChevronRightIcon size={14} className={s.navChevron} aria-hidden="true" />
      </button>
      <div id="topics-menu" className={s.dropdown} data-open={open || undefined} hidden={!open}>
        <ul className={s.dropList}>
          {topics.map((sv) => (
            <li key={sv.id}>
              <Link to={`/help/services/${sv.slug}`} className={s.dropItem} data-menu-item>
                <span className={s.dropIcon} aria-hidden="true"><TopicIcon slug={sv.slug} size={16} /></span>
                {sv.name}
              </Link>
            </li>
          ))}
        </ul>
        <Link to="/help/articles" className={s.dropAll} data-menu-item>All articles <ChevronRightIcon size={14} /></Link>
      </div>
    </div>
  );
}

/**
 * Site footer, modelled on Ecomdy's official sites (ecomdy.com: tagline + logo, link columns, legal line;
 * ecomdymedia.com: Product & Tools, Partnership, About, Open Account / Login, Blog, Terms and Policy).
 * Only links that exist today. No email, phone or social links: none are on the official sites (TO CONFIRM).
 */
const ECOMDY_MEDIA = "https://ecomdymedia.com";
const ACCOUNT_SITE = "https://tiktok.ecomdymedia.com";

function Footer() {
  const ext = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {label} <ArrowUpRightIcon size={14} className={s.extIcon} /><span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
  return (
    <footer className={s.footer}>
      <div className={s.footInner}>
        <div className={s.footTop}>
          <div className={s.footBrand}>
            <Link to="/help" className={s.brand} aria-label={`${SITE_NAME}, Ecomdy Media Support Center home`}>
              {/* Ecomdy Media logo with "Support Center" small underneath | the help center's name (brand.ts) */}
              <span className={s.logoStack}>
                <img src={logo} alt="" className={s.logo} />
                <span className={s.siteSub}>Support Center</span>
              </span>
              <span className={s.divider} aria-hidden="true" />
              <span className={s.siteName}>{SITE_NAME}</span>
            </Link>
            <p className={s.tagline}>Official TikTok agency. Stable ad accounts, expert support and help whenever you need it.</p>
          </div>

          <nav aria-label="Footer" className={s.footCols}>
            <div>
              <h2 className={s.footHead}>Help</h2>
              <ul>
                <li><Link to="/help#popular">FAQ</Link></li>
                <li><Link to="/help#how-it-works">How it works</Link></li>
                <li><Link to="/help#topics">Topics</Link></li>
                <li><Link to="/help/articles">All articles</Link></li>
                <li><Link to="/help#new-here">New to Ecomdy</Link></li>
              </ul>
            </div>
            <div>
              <h2 className={s.footHead}>Accounts</h2>
              <ul>
                <li>{ext(`${ACCOUNT_SITE}/register`, "Open an ad account")}</li>
                <li>{ext(`${ACCOUNT_SITE}/login`, "Log in to Ecomdy Media")}</li>
                <li><Link to={TEAM_LOGIN}>Support team sign in</Link></li>
              </ul>
            </div>
            <div>
              <h2 className={s.footHead}>Ecomdy Media</h2>
              <ul>
                <li>{ext(`${ECOMDY_MEDIA}/tools`, "Product & tools")}</li>
                <li>{ext(`${ECOMDY_MEDIA}/strategic-partner`, "Partnership")}</li>
                <li>{ext(`${ECOMDY_MEDIA}/casestudy/textiles`, "Case studies")}</li>
                <li>{ext(`${ECOMDY_MEDIA}/blog`, "Blog")}</li>
                <li>{ext(`${ECOMDY_MEDIA}/company-about-us`, "About us")}</li>
              </ul>
            </div>
          </nav>
        </div>

        <div className={s.footBottom}>
          <span>© {new Date().getFullYear()} Ecomdy Media. All rights reserved.</span>
          <span className={s.footLegal}>
            {ext(`${ECOMDY_MEDIA}/terms-policy`, "Terms and policy")}
          </span>
        </div>
      </div>
    </footer>
  );
}

/** Floating chat button (icon only, labelled "Chat with us" for screen readers), bottom-right on every page. Hidden while the chat is open. */
function Launcher() {
  const chat = useChat();
  // First visit only: pops in last, after the page has built itself (see lib/intro).
  const intro = useIntro();
  // Once it has popped in (or the chat has been opened), the pop-in never replays: the button comes back after
  // the chat closes exactly where the shrinking chat window became the bot.
  const [introDone, setIntroDone] = useState(false);
  useEffect(() => { if (chat.isOpen) setIntroDone(true); }, [chat.isOpen]);
  if (chat.isOpen) return null;
  const phase = introDone ? "none" : intro;
  return (
    <button type="button" className={[s.launcher, phase === "wait" && s.introWaitLauncher, phase === "play" && s.introLauncher].filter(Boolean).join(" ")}
      onAnimationEnd={(e) => { if (e.target === e.currentTarget) setIntroDone(true); }} onClick={() => chat.open()} aria-label="Chat with us" title="Chat with us" data-chat-launcher>
      <BotAvatar size={68} glow followPointer resting={chat.launcherEyesClosed} />
    </button>
  );
}
