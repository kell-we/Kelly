import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Notice, NoticeKind } from "../lib/notifications";
import { usePresent } from "../lib/motion";
import { timeAgo } from "./RecentActivity";
import s from "./NotificationBell.module.css";

/**
 * The bell in the top bar, next to the user menu. The red number = unread notifications ("9+" above 9).
 * Click it for the panel: "Notifications", All / Unread tabs, "Mark all as read".
 * Each row: the type's icon in a coloured circle, a bold title, "request title · #id", time ago in grey, a dot if unread.
 * Clicking a row marks it read and opens the request. Keyboard: Esc closes it and puts focus back on the bell.
 */
type Tab = "all" | "unread";

export function NotificationBell({ notices, isRead, onOpen, onMarkAllRead }: {
  notices: Notice[];
  isRead: (key: string) => boolean;
  onOpen: (n: Notice) => void;
  onMarkAllRead: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const panel = usePresent(open, 100);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const unread = notices.filter((n) => !isRead(n.key)).length;
  const shown = tab === "unread" ? notices.filter((n) => !isRead(n.key)) : notices;
  const now = new Date();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const label = unread ? `Notifications, ${unread} unread` : "Notifications";

  return (
    <div className={s.root} ref={rootRef}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); buttonRef.current?.focus(); } }}>
      <button ref={buttonRef} type="button" className={s.bell} aria-label={label} aria-expanded={open}
        aria-controls={open ? `${id}-panel` : undefined} onClick={() => setOpen((o) => !o)}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && <span className={s.count} aria-hidden="true">{unread > 9 ? "9+" : unread}</span>}
      </button>

      {panel.item && (
        <div id={`${id}-panel`} role="region" aria-label="Notifications" aria-hidden={panel.leaving || undefined}
          className={`${s.panel} ${panel.leaving ? "motion-pop-leave" : "motion-pop"}`}>
          <div className={s.head}>
            <p className={s.title}>Notifications</p>
            {unread > 0 && <button type="button" className={s.markAll} onClick={onMarkAllRead}>Mark all as read</button>}
          </div>
          <div className={s.tabs} role="group" aria-label="Show">
            {(["all", "unread"] as const).map((t) => (
              <button key={t} type="button" className={s.tab} aria-pressed={tab === t} onClick={() => setTab(t)}>
                {t === "all" ? "All" : "Unread"}
                {t === "unread" && unread > 0 && <span className={s.tabCount}>{unread}</span>}
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className={s.empty}>{tab === "unread" ? "You're all caught up." : "Nothing yet. Requests assigned to you show up here."}</p>
          ) : (
            <ul className={s.list}>
              {shown.map((n) => {
                const fresh = !isRead(n.key);
                return (
                  <li key={n.key}>
                    <button type="button" className={`${s.item} ${fresh ? s.unread : ""}`}
                      onClick={() => { setOpen(false); onOpen(n); }}>
                      <span className={`${s.icon} ${s[kindTone[n.kind]]}`} aria-hidden="true">{kindIcon[n.kind]}</span>
                      <span className={s.text}>
                        <span className={s.line}>{n.title}{fresh && <span className="sr-only"> (unread)</span>}</span>
                        <span className={s.req} title={`${n.requestTitle} · #${n.requestId}`}>{n.requestTitle} · #{n.requestId}</span>
                        <time className={s.time} dateTime={n.at}>{timeAgo(n.at, now)}</time>
                      </span>
                      <span className={s.dot} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- Type icons (24×24, 2px stroke) and their circle colours ----------
const svg = (d: ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const alert = svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5h.01" /></>);
const personPlus = svg(<><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 12 0v1M19 8v6M16 11h6" /></>);
const arrows = svg(<><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" /></>);
const chat = svg(<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />);
const arrowUp = svg(<path d="M12 19V5M5 12l7-7 7 7" />);
const shield = svg(<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6Z" />);

const clock = svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);

const kindIcon: Record<NoticeKind, ReactNode> = {
  urgent: alert, assigned: personPlus, reassigned: arrows, replied: chat, escalated: arrowUp, sent_back: arrowUp, appeal: shield, reminder: clock,
};
const kindTone: Record<NoticeKind, "red" | "indigo" | "green" | "orange"> = {
  urgent: "red", assigned: "indigo", reassigned: "indigo", replied: "green", escalated: "orange", sent_back: "orange", appeal: "red", reminder: "indigo",
};
