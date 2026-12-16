import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@shared/components";
import type { ID } from "@shared/types";
import { clearPrefetchedActivity, getActivity, peekPrefetchedActivity, useActivityVersion, type ActivityEvent, type ActivityType } from "../lib/activity";
import { me } from "../lib/me";
import s from "./RecentActivity.module.css";

/**
 * "Recent activity" (Overview, right column): the latest events this viewer may see (lib/activity).
 * - No inner scroll: shows as many rows as fit the rest of the column (at most 8, at least 3), each fully visible.
 *   "See all" shows up to 20 in place; the card grows and the page scrolls. One column (below 1100px): 8, natural height.
 * - New events slide in on top with a short tint highlight (off with reduced motion).
 * - aria-live="polite" is switched on only after the first load, so screen readers hear new events, not the first 8.
 * Colours: main colour + tint, greys, green only for the solved check. No "Late" tag: urgency comes from rules, not time.
 */

/** SHORT is exported so the welcome after sign-in can load the same first list (lib/activity prefetchActivity). */
export const RECENT_ACTIVITY_SHORT = 8;
const SHORT = RECENT_ACTIVITY_SHORT, LONG = 20;
/** Every row is exactly this tall (2 one-line texts: 20 + 2 + 18), with this gap: see .row / .list in the CSS. */
const ROW = 40, GAP = 16;
const NARROW = "(max-width: 1099px)";

/** How many rows fit the box. `on` = false (one column, or "See all"): no limit. */
function useFit(on: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(SHORT);
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) { setFit(LONG); return; }
    const ro = new ResizeObserver(([entry]) => {
      setFit(Math.max(1, Math.min(SHORT, Math.floor((entry.contentRect.height + GAP) / (ROW + GAP)))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [on]);
  return [ref, fit] as const;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(NARROW).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(NARROW);
    if (!mq) return;
    const on = () => setNarrow(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return narrow;
}
type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; items: ActivityEvent[] };

export function RecentActivity({ className }: { className?: string }) {
  const [expanded, setExpanded] = useState(false);
  // Straight after sign-in the first list was loaded during the welcome: start filled, no grey placeholders.
  const [prefilled] = useState(() => peekPrefetchedActivity(me, SHORT));
  useEffect(() => { clearPrefetchedActivity(); }, []);
  const [state, setState] = useState<State>(prefilled ? { kind: "ready", items: prefilled } : { kind: "loading" });
  const [fresh, setFresh] = useState<Set<ID>>(new Set());
  const [live, setLive] = useState(false);
  const seen = useRef<Set<ID> | null>(prefilled ? new Set(prefilled.map((e) => e.id)) : null); // null until the first load
  const newest = useRef(prefilled?.[0]?.time ?? "");
  const version = useActivityVersion();
  const limit = expanded ? LONG : SHORT;
  const narrow = useNarrow();
  const fitting = !expanded && !narrow; // the box fills the column and shows only whole rows
  const [boxRef, fit] = useFit(fitting);

  const call = useRef(0); // only the latest call may change the screen
  const load = useCallback(async (quiet: boolean) => {
    const n = ++call.current;
    if (!quiet) setState({ kind: "loading" });
    try {
      const items = await getActivity(me, { limit });
      if (n !== call.current) return;
      // New = not seen before AND newer than anything seen (so older rows from "See all" don't flash).
      if (seen.current) {
        const added = items.filter((e) => !seen.current!.has(e.id) && e.time > newest.current).map((e) => e.id);
        if (added.length) setFresh(new Set(added));
      } else seen.current = new Set();
      items.forEach((e) => seen.current!.add(e.id));
      if (items[0] && items[0].time > newest.current) newest.current = items[0].time;
      setState({ kind: "ready", items });
    } catch {
      if (n !== call.current) return;
      // A failed quiet refresh keeps what's on screen.
      setState((prev) => (quiet && prev.kind === "ready" ? prev : { kind: "error" }));
    }
  }, [limit]);

  // First load, then quietly on every new event or "See all".
  const loaded = useRef(prefilled !== null); // prefilled: the first load is a quiet refresh
  useEffect(() => {
    const quiet = loaded.current;
    loaded.current = true;
    load(quiet);
  }, [load, version]);
  // Leaving the page: drop any answer still on its way.
  useEffect(() => () => { call.current++; }, []);

  // Announce changes only after the first list is on screen.
  useEffect(() => { if (state.kind === "ready" && !live) setLive(true); }, [state.kind, live]);

  // "5m ago" stays right.
  const [, tick] = useState(0);
  useEffect(() => { const t = window.setInterval(() => tick((n) => n + 1), 60_000); return () => window.clearInterval(t); }, []);

  const now = new Date();
  const items = state.kind === "ready" ? state.items : [];
  const shown = fitting ? items.slice(0, fit) : items;
  return (
    <section className={`${s.card} ${className ?? ""}`} aria-labelledby="ov-activity">
      <div className={s.head}>
        <h2 id="ov-activity" className={s.title}>Recent activity</h2>
        {(expanded || items.length > shown.length || items.length >= SHORT) && (
          <button type="button" className={s.seeAll} aria-expanded={expanded} aria-controls="ov-activity-list" onClick={() => setExpanded((v) => !v)}>
            {expanded ? "Show less" : "See all"}
          </button>
        )}
      </div>

      <div ref={boxRef} className={fitting ? s.fill : undefined}>
        {state.kind === "loading" && (
          <>
            <span className="sr-only" role="status">Loading activity…</span>
            <ul className={s.list} aria-hidden="true">
              {Array.from({ length: fitting ? Math.min(5, fit) : 5 }, (_, i) => (
                <li key={i} className={s.row}>
                  <span className={`${s.avatar} ${s.grey}`} />
                  <span className={s.body}><span className={s.greyBar} /><span className={s.greyBarSmall} /></span>
                </li>
              ))}
            </ul>
          </>
        )}

        {state.kind === "error" && (
          <div className={s.error} role="alert">
            <p>Couldn't load activity.</p>
            <Button variant="secondary" onClick={() => load(false)}>Try again</Button>
          </div>
        )}

        {state.kind === "ready" && items.length === 0 && <p className={s.empty}>No activity yet.</p>}

        {state.kind === "ready" && items.length > 0 && (
          <ol id="ov-activity-list" className={s.list} aria-live={live ? "polite" : undefined} aria-relevant="additions">
            {shown.map((e) => <Row key={e.id} e={e} isNew={fresh.has(e.id)} now={now} />)}
          </ol>
        )}
      </div>
    </section>
  );
}

// ---------- One row ----------

const verbs: Record<ActivityType, string> = {
  new_request: "opened",
  assigned: "assigned",
  replied: "replied to",
  note: "added a note to",
  asked_info: "asked for more info on",
  solved: "solved",
  added_to_chatbot: "added a chatbot answer from",
  escalated: "escalated",
  auto_escalated: "escalated",
  sent_back: "sent back",
  unblocked: "unblocked",
  kept_blocked: "kept the block on",
};

function Row({ e, isNew, now }: { e: ActivityEvent; isNew: boolean; now: Date }) {
  const verb = e.type === "assigned" && e.assignee ? `assigned ${e.assignee} to` : verbs[e.type];
  // Only the #id is a link. Ecomdy after Send back can't open the request any more: plain grey text then.
  const id = e.href
    ? <Link to={e.href} className={s.id} aria-label={`#${e.requestId} ${e.requestTitle}`}>#{e.requestId}</Link>
    : <span className={`${s.id} ${s.idPlain}`}>#{e.requestId}</span>;
  return (
    <li className={`${s.row} ${isNew ? s.isNew : ""}`}>
      <Avatar e={e} />
      <span className={s.body}>
        <span className={s.line} title={e.requestTitle}>
          {e.type === "auto_escalated" ? (
            // No "System" actor: the request is the subject.
            <>{id}<span className={s.verb}>auto-escalated ·</span></>
          ) : (
            <><span className={s.verb}><span className={s.actor}>{e.isMe ? `${e.actor} (you)` : e.actor}</span> {verb}</span>{id}</>
          )}
          <span className={s.reqTitle} title={e.requestTitle}>{e.requestTitle}</span>
        </span>
        <span className={s.meta} title={`${e.partner ? `${e.partner} · ` : ""}${timeAgo(e.time, now)}`}>
          {e.partner && <>{e.partner} · </>}
          <time dateTime={e.time}>{timeAgo(e.time, now)}</time>
        </span>
      </span>
    </li>
  );
}

function Avatar({ e }: { e: ActivityEvent }) {
  const check = e.type === "solved" && (
    <span className={s.check} aria-hidden="true">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
    </span>
  );
  if (e.actorKind === "person") {
    return (
      <span className={`${s.avatar} ${e.isMe ? s.me : s.person}`} aria-hidden="true">
        {e.actor.slice(0, 2).toUpperCase()}{check}
      </span>
    );
  }
  return <span className={`${s.avatar} ${s.grey}`} aria-hidden="true">{icons[e.actorKind]}{check}</span>;
}

// ---------- Time: "Just now", "5m ago", "3h ago", "Yesterday 4:20 PM", "7 Dec, 4:20 PM" (working clock, UTC+7) ----------

const TZ = "Asia/Ho_Chi_Minh";
const dayKey = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: TZ });
const clock = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ });

export function timeAgo(iso: string, now: Date): string {
  const at = new Date(iso);
  const mins = Math.floor((now.getTime() - at.getTime()) / 60_000);
  if (dayKey(at) === dayKey(now)) {
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ago`;
  }
  if (dayKey(at) === dayKey(new Date(now.getTime() - 86400_000))) return `Yesterday ${clock(at)}`;
  return `${at.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ })}, ${clock(at)}`;
}

// ---------- Icons for the chatbot, the system and "Ecomdy team" (grey circle) ----------
const icon = (d: ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const icons: Record<"chatbot" | "system" | "team", ReactNode> = {
  chatbot: icon(<><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4v4M9 13h.01M15 13h.01" /></>),
  system: icon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  team: icon(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" /></>),
};
