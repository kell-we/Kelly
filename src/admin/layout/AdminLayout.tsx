import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "@shared/api";
import { me } from "../lib/me";
import { isDecided, requestStatus } from "../lib/requests";
import { appealsFor, useRequestsVersion, withLocal } from "../lib/store";
import "../theme.css";
import s from "./AdminLayout.module.css";

const isInbox = (p: string) => p === "/admin" || p === "/admin/";

const nav = [
  // Inbox stays active on request detail, which belongs to it.
  { to: "/admin", label: "Inbox", match: (p: string) => isInbox(p) || p.startsWith("/admin/requests") },
  { to: "/admin/library", label: "Answer library", match: (p: string) => p.startsWith("/admin/library") },
  { to: "/admin/settings", label: "Settings", match: (p: string) => p.startsWith("/admin/settings") },
];

/**
 * Partner admin shell: sidebar + header bar + page. Loads the admin style guide (theme.css).
 * White label: the partner's own logo goes in the box. Never show "Ecomdy" as a brand here.
 */
export function AdminLayout() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [openCount, setOpenCount] = useState<number | null>(null);
  const [myName, setMyName] = useState("");

  // Re-count whenever a request changes (Solve, Reopen…), so the number always matches the Inbox.
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    Promise.all([api.listConversations(me), api.listTeam(me)])
      .then(async ([conversations, team]) => {
        const appeals = await appealsFor(conversations);
        if (!live) return;
        // Requests not done yet: not Solved, and not an appeal that's been decided. The bot's own chats don't count.
        const notDone = conversations.map(withLocal).filter((c) => {
          const appeal = c.appealId ? appeals.get(c.appealId) : undefined;
          return c.status !== "bot_answering" && requestStatus(c, appeal) !== "solved" && !isDecided(appeal);
        });
        setOpenCount(notDone.length);
        setMyName(team.find((a) => a.id === me.agentId)?.firstName ?? "");
      })
      // The count and name are extras: if they fail, the Inbox shows its own error.
      .catch(() => {});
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
    navigate({ pathname: "/admin", search: qs ? `?${qs}` : "" }, { replace: onInbox });
  }

  return (
    <div className="admin-theme">
      <div className={s.shell}>
        <aside className={s.sidebar}>
          <div className={s.logo} role="img" aria-label="Partner logo">Partner logo</div>
          <nav aria-label="Admin">
            <ul className={s.navList}>
              {nav.map((item) => {
                const active = item.match(pathname);
                const count = item.to === "/admin" ? openCount : null;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className={[s.navLink, active && s.active].filter(Boolean).join(" ")}
                      aria-current={active ? "page" : undefined}
                    >
                      {item.label}
                      {count !== null && (
                        <span className={s.navCount} title="Not solved yet">
                          {count}<span className="sr-only"> not solved yet</span>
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
            <div className={s.user}>
              <span className={s.avatar} aria-hidden="true">{myName.charAt(0)}</span>
              <span className={s.userText}>
                <span className={s.userName}>{myName || " "}</span>
                <span className={s.userRole}>Partner admin</span>
              </span>
            </div>
          </header>
          <div className={s.page}>
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
