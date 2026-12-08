import { useEffect, useLayoutEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigationType } from "react-router-dom";
import { Button } from "@shared/components";
import { ChatProvider, useChat } from "../chat/ChatContext";
import { SessionProvider, useSession } from "../auth/session";
import { ArrowUpRightIcon, ChatDotsIcon } from "../components/Icons";
import logo from "../assets/ecomdy-media-logo.svg";
import s from "./SiteLayout.module.css";

/** Support Center website frame: skip link, top nav, page, chat launcher (D1–D5). */
export function SiteLayout() {
  return (
    <SessionProvider>
    <ChatProvider>
      <ScrollToTop />
      <a href="#main" className={s.skip}>Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1} className={s.main}>
        <Outlet />
      </main>
      <Footer />
      <Launcher />
    </ChatProvider>
    </SessionProvider>
  );
}

/** Fired by the help home once its sections have loaded (see HelpHome). */
export const HOME_READY = "sc:home-ready";
let homeIsReady = false;
if (typeof window !== "undefined") {
  window.addEventListener(HOME_READY, () => { homeIsReady = true; });
}
/** Where the help home was scrolled to, kept while you visit other pages (not across a full reload). */
let homeScrollY = 0;
const isHome = (path: string) => /^\/help\/?$/.test(path);

/**
 * Every new page starts at the top, including when you go Back and then open a page again.
 * (BrowserRouter keeps the window's scroll position between pages by default.)
 * Exception: going Back/Forward to the help home returns to where you left it. Opening the home from a link
 * (logo, nav) still starts at the top.
 * Not when only the search words (?q=) change, and not for links to a section (#topics): the page scrolls there.
 */
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const navType = useNavigationType(); // "POP" = Back/Forward
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  }, []);

  // While on the home page, keep note of how far down it is.
  useEffect(() => {
    if (!isHome(pathname)) { homeIsReady = false; return; }
    // Check the live address: the reset to the top on the next page must not overwrite the saved spot.
    const save = () => { if (isHome(window.location.pathname)) homeScrollY = window.scrollY; };
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [pathname]);

  useLayoutEffect(() => {
    if (hash) return;
    if (isHome(pathname) && navType === "POP" && homeScrollY > 0) {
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
  }, [pathname, hash, navType]);
  return null;
}

function Header() {
  const chat = useChat();
  const { customer, signOut } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMenuOpen(false), [location]);
  // On the help home and sign-in page the header sits on the page's tint (Figma v4 D1).
  const onHome = /^\/help(\/sign-in)?\/?$/.test(location.pathname);
  // Sticky header: switch to white + bottom line once the page has scrolled.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = (
    <>
      <Link to="/help#topics">Topics</Link>
      <Link to="/help#popular">Popular questions</Link>
      {/* Pre-sales articles */}
      <Link to="/help/services/new-to-ecomdy">New to Ecomdy</Link>
    </>
  );

  return (
    <header className={[s.header, onHome && s.headerTint, scrolled && s.headerScrolled].filter(Boolean).join(" ")}>
      <div className={s.bar}>
        <Link to="/help" className={s.brand} aria-label="Ecomdy Media Support Center home">
          <img src={logo} alt="" className={s.logo} />
          <span className={s.divider} aria-hidden="true" />
          <span className={s.siteName}>Support Center</span>
        </Link>
        <nav aria-label="Main" className={s.nav}>
          {links}
          <span className={s.navActions}>
            {/* Lark sign-in for registered customers and admins (website only, never in the product chat).
                Chat lives in the floating "Chat with us" launcher (bottom right), not in the header. */}
            {customer ? (
              // Signed in: avatar only (name for screen readers and on hover), goes to the account page.
              <Link to="/help/account" className={s.account} aria-label={`Your account (${customer.name})`} title={`Your account · ${customer.email}`}>
                <span className={s.avatar} aria-hidden="true">{customer.firstName[0]}</span>
              </Link>
            ) : (
              <Button variant="secondary" href="/help/sign-in" className={s.navButton}>Sign in</Button>
            )}
          </span>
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
          {links}
          {customer ? (
            <>
              <Link to="/help/account">Your account</Link>
              <button type="button" onClick={() => { setMenuOpen(false); signOut(); }}>Sign out</button>
            </>
          ) : (
            <Link to="/help/sign-in">Sign in</Link>
          )}
          <button type="button" onClick={() => { setMenuOpen(false); chat.open(); }}>Chat with us</button>
        </nav>
      )}
    </header>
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
  const { customer } = useSession();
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
            <Link to="/help" className={s.brand} aria-label="Ecomdy Media Support Center home">
              <img src={logo} alt="" className={s.logo} />
              <span className={s.divider} aria-hidden="true" />
              <span className={s.siteName}>Support Center</span>
            </Link>
            <p className={s.tagline}>Official TikTok agency. Stable ad accounts, expert support and help whenever you need it.</p>
          </div>

          <nav aria-label="Footer" className={s.footCols}>
            <div>
              <h2 className={s.footHead}>Help</h2>
              <ul>
                <li><Link to="/help#topics">Topics</Link></li>
                <li><Link to="/help#popular">Popular questions</Link></li>
                <li><Link to="/help/articles">All articles</Link></li>
                <li><Link to="/help/services/new-to-ecomdy">New to Ecomdy</Link></li>
              </ul>
            </div>
            <div>
              <h2 className={s.footHead}>Your account</h2>
              <ul>
                <li>{customer
                  ? <Link to="/help/account">Your Support Center account</Link>
                  : <Link to="/help/sign-in">Sign in to Support Center</Link>}</li>
                <li>{ext(`${ACCOUNT_SITE}/register`, "Open an ad account")}</li>
                <li>{ext(`${ACCOUNT_SITE}/login`, "Log in to Ecomdy Media")}</li>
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
  if (chat.isOpen) return null;
  return (
    <button type="button" className={s.launcher} onClick={() => chat.open()} aria-label="Chat with us" title="Chat with us">
      <ChatDotsIcon size={36} />
    </button>
  );
}
