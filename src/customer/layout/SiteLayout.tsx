import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Button } from "@shared/components";
import { ChatProvider, useChat } from "../chat/ChatContext";
import s from "./SiteLayout.module.css";

/** Support Center website frame: skip link, top nav, page, chat launcher (D1–D5). */
export function SiteLayout() {
  return (
    <ChatProvider>
      <a href="#main" className={s.skip}>Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1} className={s.main}>
        <Outlet />
      </main>
      <Launcher />
    </ChatProvider>
  );
}

function Header() {
  const chat = useChat();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMenuOpen(false), [location]);

  return (
    <header className={s.header}>
      <div className={s.bar}>
        {/* TO CONFIRM: site name and branding (supervisor asked us to suggest a name). */}
        <Link to="/help" className={s.logo} aria-label="Support Center home">Support Center logo</Link>
        <nav aria-label="Main" className={s.nav}>
          <Link to="/help#services">Services</Link>
          <Link to="/help/articles">Help articles</Link>
          <Button variant="secondary" onClick={() => chat.open()}>Chat with us</Button>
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
          <Link to="/help#services">Services</Link>
          <Link to="/help/articles">Help articles</Link>
          <button type="button" onClick={() => { setMenuOpen(false); chat.open(); }}>Chat with us</button>
        </nav>
      )}
    </header>
  );
}

/** Floating "Chat with us" button, bottom-right on every page. Hidden while the chat is open. */
function Launcher() {
  const chat = useChat();
  if (chat.isOpen) return null;
  return (
    <button type="button" className={s.launcher} onClick={() => chat.open()}>
      <span aria-hidden="true">💬</span> Chat with us
    </button>
  );
}
