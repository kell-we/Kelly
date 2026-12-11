import { useEffect, useId, useRef, useState } from "react";
import type { Notice } from "../lib/notifications";
import { usePresent } from "../lib/motion";
import { dueDateText } from "../lib/time";
import s from "./NotificationBell.module.css";

/**
 * The bell in the top bar, next to the user menu. The red number = unread notifications.
 * Click it for the list: each item opens its request (and counts as read). "Mark all as read" at the top.
 * Keyboard: Esc closes it and puts focus back on the bell.
 */
export function NotificationBell({ notices, isRead, onOpen, onMarkAllRead }: {
  notices: Notice[];
  isRead: (key: string) => boolean;
  onOpen: (n: Notice) => void;
  onMarkAllRead: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panel = usePresent(open, 100);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const unread = notices.filter((n) => !isRead(n.key)).length;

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
          {notices.length === 0 ? (
            <p className={s.empty}>Nothing new. Requests assigned to you show up here.</p>
          ) : (
            <ul className={s.list}>
              {notices.map((n) => {
                const fresh = !isRead(n.key);
                return (
                  <li key={n.key}>
                    <button type="button" className={`${s.item} ${fresh ? s.unread : ""}`}
                      onClick={() => { setOpen(false); onOpen(n); }}>
                      <span className={s.dot} aria-hidden="true" />
                      <span className={s.text}>
                        <span className={s.line}>{n.text}{fresh && <span className="sr-only"> (unread)</span>}</span>
                        <time className={s.time} dateTime={n.at}>{dueDateText(n.at)}</time>
                      </span>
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
