import { useEffect, useLayoutEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { ChatProvider, useChat } from "../chat/ChatContext";
import { Footer } from "./Footer";
import { HidyMascot } from "../components/HidyMascot";
import { useIntro } from "../lib/intro";
import logo from "../assets/ecomdy-media-logo.svg";
import { prefetchArticleFromLink } from "../lib/articleData";
import s from "./SiteLayout.module.css";
import { SITE_NAME } from "../brand";
import { appPath } from "../lib/basePath";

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
 * Not when only the search words (?q=) change, and not for links to a section (#popular): the page scrolls there.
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
    const save = () => { if (isHome(appPath())) saveHomeY(window.scrollY); };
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

  // Home page sections, in the order they appear on the page (user, 2026-12-17): FAQ (in the hero), How it
  // works (the video), Why Ecomdy, New to Ecomdy. Topics moved into the FAQ as filter chips (1A, 2026-12-16), so
  // there's no Topics link or dropdown any more.
  // "New to Ecomdy" = the home page's "Just getting started?" section (its own link goes on to all the guides).
  const links = () => (
    <>
      <Link to="/help#popular">FAQ</Link>
      <Link to="/help#video">How it works</Link>
      <Link to="/help#why">Why Ecomdy</Link>
      <Link to="/help#new-here">New to Ecomdy</Link>
    </>
  );

  return (
    <header className={[s.header, onHome && s.headerTint, scrolled && s.headerScrolled, intro === "wait" && s.introWaitHeader, intro === "play" && s.introHeader].filter(Boolean).join(" ")}>
      <div className={s.bar}>
        {/* Help home puts the "Your chats" burger here (HeroChat, via a portal). Empty elsewhere. */}
        <span id="nav-menu-slot" className={s.menuSlot} />
        <Link to="/help" className={s.brand} aria-label={`${SITE_NAME}, Ecomdy Media Support Center home`}>
          {/* Ecomdy Media logo with "Support Center" small underneath | the help center's name (brand.ts) */}
          <span className={s.logoStack}>
            <img src={logo} alt="" className={s.logo} />
            <span className={s.siteSub}>Support Center</span>
          </span>
          <span className={s.siteName}><HidyMascot size={30} />{SITE_NAME}</span>
        </Link>
        <nav aria-label="Main" className={s.nav}>
          {links()}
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
          {links()}
          <button type="button" onClick={() => { setMenuOpen(false); chat.open(); }}>Chat with us</button>
        </nav>
      )}
    </header>
  );
}



