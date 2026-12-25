import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { useChat } from "../chat/ChatContext";
import { Composer, MessageLog } from "../chat/ChatLog";
import { dayLong, decideBy, isDecided } from "../chat/appeal";
import { CHAT_STATUS, chatStatus } from "../chat/history";
import type { IntroPhase } from "../lib/intro";
import { useMediaQuery } from "../lib/useMediaQuery";
import { sweepBorder, useFlowBorder } from "../lib/useFlowBorder";
import { ChatIcon, CheckCircleIcon, ClockIcon, LockIcon, HistoryIcon, SquarePenIcon, WifiOffIcon, XIcon } from "./Icons";
import s from "./HeroChat.module.css";
import { ASSISTANT_NAME } from "../brand";

/** Same soft wave as v1's Ask panel: deep blue → electric → light blue → electric, three times round. */
const WAVE = ["#2f2bc6", "#3d7bff", "#c4d5ff", "#3d7bff"];
const FLOW_WAVE = [...WAVE, ...WAVE, ...WAVE];
/** Typed into the empty box one after another, so people see what they can ask. */
const EXAMPLES = [
  "Why is my ad account under review?",
  "How long does a top-up take?",
  "How do I appeal a blocked account?",
  "Which service should I start with?",
];

/**
 * Help home v2 hero: the chat IS the first section (supervisor, 2026-12-11: one big input, a history tab,
 * history saved on the device, no sign-in; Claude only as the reference for seeing past chats, not a copy of
 * its layout). Before the first message: "New reply in …" above the headline when a reply is waiting (the online status sits inside the box),
 * headline, big message box, then whatever the page puts below (FAQ). "Your chats" is a sidebar on the left
 * (ChatSidebar, mockups 1–3, 2026-12-16), opened and closed with a burger, in both states.
 * After it: the conversation, in a chat card, with the box docked at the bottom.
 * Shares its conversation with the floating chat on other pages (chat/engine.ts).
 */
export function HeroChat({ intro, below }: { intro: IntroPhase; below?: ReactNode }) {
  const chat = useChat();
  const { engine } = chat;
  const { items, typing, step, history, chatId, online, unread } = engine;
  const started = items.length > 0;

  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // Register as "the chat" on this page, and tell the layout when it's on screen (the chat button hides then).
  const { setInline, setInlineVisible } = chat;
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    setInline({ el, focus: () => input.current?.focus({ preventScroll: true }) });
    const io = new IntersectionObserver(([e]) => setInlineVisible(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => { io.disconnect(); setInline(null); };
  }, [setInline, setInlineVisible]);

  // Flowing border on the message box (as on v1's Ask panel); draws itself round once after the intro.
  const box = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const glow = useRef<HTMLSpanElement>(null);
  useFlowBorder(box, [ring], FLOW_WAVE, 3800);
  useEffect(() => {
    if (intro !== "play" || !box.current || !ring.current) return;
    let cancel = () => {};
    const t = window.setTimeout(() => {
      if (box.current && ring.current) cancel = sweepBorder(box.current, ring.current, glow.current, 850);
    }, 700);
    return () => { clearTimeout(t); cancel(); };
  }, [intro]);

  // Newest message in view (inside the chat only: the page itself never jumps).
  useLayoutEffect(() => {
    const el = scroller.current;
    // The appeal form is tall: start at its top, not its Send button.
    const form = step === "appealForm" && el?.querySelector<HTMLElement>("[data-appeal-form]");
    if (el && form) { el.scrollTo({ top: el.scrollTop + form.getBoundingClientRect().top - el.getBoundingClientRect().top - 16, behavior: "smooth" }); return; }
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: items.length > 1 ? "smooth" : "auto" });
  }, [items, typing, step]);

  const focusInput = () => input.current?.focus({ preventScroll: true });
  // Opening and closing the chat (welcome hero <-> chat card) morph into each other: the message box glides
  // between its two places while the hero grows into the card, or shrinks back. One function for both
  // directions, so closing is always opening played backwards. Browsers without View Transitions, and reduced
  // motion, just switch.
  const morph = (fn: () => void) => {
    const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (!d.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { fn(); return; }
    d.startViewTransition(() => flushSync(fn));
  };
  const newChat = () => { morph(() => engine.newChat()); focusInput(); };
  const openChat = (id: string) => { if (started) engine.openChat(id); else morph(() => engine.openChat(id)); };
  // The first message opens the chat with the morph. (In the welcome state a non-empty message is always
  // accepted. "busy" tells the box not to clear itself yet: it clears when it becomes the chat's box, see Composer.)
  const composerEngine = useMemo(
    () => (started ? engine : { ...engine, send: (text: string) => { if (!text.trim()) return "ok" as const; morph(() => engine.send(text)); return "busy" as const; } }),
    [engine, started],
  );
  const current = history.find((c) => c.id === chatId);

  const composer = (
    <div ref={box} className={s.composerBox}>
      <span ref={glow} className={s.flowGlow} aria-hidden="true" />
      <span ref={ring} className={s.flowRing} aria-hidden="true" />
      <Composer
        engine={composerEngine}
        inputRef={input}
        variant="hero"
        welcome={!started}
        examples={EXAMPLES}
        status={
          // Offline: the bar above says so; "Online" (our team) next to it would contradict it.
          !online ? undefined
            : !started
            ? <><span className={s.online}><span className={s.dot} aria-hidden="true" /><span>Online<span className={s.onlineMore}> · replies within ~4 hrs</span></span></span></>
            : engine.appeal && !isDecided(engine.appeal)
              ? <span className={s.statusText}><span className={s.dotAmber} aria-hidden="true" /> Decision by {dayLong(decideBy(engine.appeal.sentAt))}</span>
            : step === "handed"
              ? <span className={s.statusText}><span className={s.dotAmber} aria-hidden="true" /> Looking into it</span>
              : <span className={s.statusText}><span className={s.dot} aria-hidden="true" /> Online · replies within ~4 hrs</span>
        }
      />
    </div>
  );

  // One structure for both states, so the message box keeps its place in the tree and never remounts (focus
  // and the flowing border stay) when the first message is sent. Before it: a normal website hero (headline,
  // big box, popular questions, "Your chats"). After it: the same column becomes a chat card.
  // "Your chats" sidebar (mockups 1–3, user 2026-12-16): a panel down the left edge, opened and closed with a burger.
  // Wide screens: it sits beside the hero, which moves right to make room (user, 2026-12-16). Each visit starts open
  // if this device has past chats, closed if it has none (user, 2026-12-16); it stays closed when the first chat is
  // started, and opening/closing is only for this visit (not remembered). Narrower screens: it opens over the page,
  // closed by default.
  const wide = useMediaQuery(SIDEBAR_WIDE);
  const [sbWideOpen, setSbWideOpen] = useState(() => history.length > 0);
  const [sbOverlay, setSbOverlay] = useState(false); // narrow screens only
  const sbOpen = wide ? sbWideOpen : sbOverlay;
  const setSidebar = (open: boolean) => { if (wide) setSbWideOpen(open); else setSbOverlay(open); };
  // Closing a chat goes back to the hero with the sidebar open (wide screens), so the chat just closed is right
  // there in "Your chats" (user, 2026-12-16).
  const closeChat = () => morph(() => { engine.newChat(); if (wide) setSbWideOpen(true); });
  const pick = (id: string) => { openChat(id); focusInput(); if (!wide) setSbOverlay(false); };
  const startNew = () => { if (started) newChat(); else focusInput(); if (!wide) setSbOverlay(false); };
  const remove = (id: string) => { if (started && id === chatId) morph(() => engine.deleteChat(id)); else engine.deleteChat(id); };
  const clearAll = () => {
    if (!window.confirm("Delete all chats saved on this device?")) return;
    if (started) morph(() => engine.clearHistory()); else engine.clearHistory();
  };

  return (
    <>
    <ChatSidebar open={sbOpen} overlay={!wide} onToggle={setSidebar} onPick={pick} onNew={startNew} onDelete={remove} onClear={clearAll} />
    <div ref={root} className={[s.hero, started ? s.chatMode : s.welcomeMode, sbOpen && wide && s.heroShifted, intro === "wait" && s.introWait, intro === "play" && s.intro].filter(Boolean).join(" ")}>
      {started && (
        <div className={s.topbar}>
          {/* Your chats and New chat live in the sidebar now; this keeps the title centred. */}
          <span className={s.topSpacer} aria-hidden="true" />
          <span className={s.topTitle}>{current?.title ?? "New chat"}</span>
          {/* Back to the hero. The chat stays in Your chats (a team reply still shows up there and above the
              headline). */}
          <button type="button" className={s.close} onClick={closeChat} aria-label="Close chat" title="Close chat">
            <XIcon size={18} />
          </button>
        </div>
      )}
      {!online && <p className={s.offline} role="status"><WifiOffIcon size={16} /> You're offline. Messages send when you're back.</p>}

      {started ? (
        <div ref={scroller} className={s.thread}>
          {/* Visually hidden here, but keeps one h1 on the page. */}
          <h1 id="hero-title" className="sr-only">{ASSISTANT_NAME} · Ecomdy Support</h1>
          <MessageLog engine={engine} wide />
        </div>
      ) : (
        <div className={s.welcome}>
          {unread.length > 0 ? (
            // A team reply is waiting (saved on this device): the first thing a returning customer sees.
            <button type="button" className={s.notice} onClick={() => { openChat(unread[0].id); focusInput(); }}>
              <span className={s.noticeDot} aria-hidden="true" />
              <span className={s.noticeText}>New reply in <strong>“{unread[0].title}”</strong></span>
              <span className={s.noticeGo}>Open chat →</span>
            </button>
          ) : null}
          <h1 id="hero-title" className={s.h1}>
            Hello, how can we <span className={s.accent}>help today?</span>
          </h1>
        </div>
      )}
      {/* While the appeal form is open it is the only thing to fill in; Cancel brings the box back. */}
      <div className={s.dock} hidden={started && step === "appealForm"}>{composer}</div>
      {!started && below && <div className={s.below}>{below}</div>}
    </div>
    </>
  );
}

/** Room for the sidebar beside the 800px hero: 280 panel + 32 gap + 800 + 24, with some to spare. */
const SIDEBAR_WIDE = "(min-width: 1180px)";

/** Groups chats by when they were last active: today, or earlier. */
function isToday(ms: number) {
  const d = new Date(ms), n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}

/**
 * "Your chats" (mockups 1–3, user 2026-12-16; the floating card, mockup 4, was rejected): a white panel down the
 * left edge under the header, like the chat lists in ChatGPT / Claude. Burger to open and close (same spot both ways). New chat, the chats
 * grouped Today / Earlier, each with its status (Looking into it / Replied / Solved; unread reply = bold + red dot; the chat you're in = light blue; hover shows ×
 * to delete), then the "this device only" note and Clear all. Narrow screens: opens over the page; Esc or a
 * click outside closes it.
 */
function ChatSidebar({ open, overlay, onToggle, onPick, onNew, onDelete, onClear }: {
  open: boolean; overlay: boolean; onToggle: (open: boolean) => void; onPick: (id: string) => void;
  onNew: () => void; onDelete: (id: string) => void; onClear: () => void;
}) {
  const { engine } = useChat();
  const { history, chatId, unread, items } = engine;
  const started = items.length > 0;
  const card = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById("nav-menu-slot")); }, []);

  useEffect(() => {
    if (!open || !overlay) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!card.current?.contains(t) && !toggle.current?.contains(t)) onToggle(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { onToggle(false); toggle.current?.focus(); } };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, overlay, onToggle]);

  // Dot on the history icon while there's any chat (user, 2026-12-24): the most recent chat's status colour,
  // or red while a reply hasn't been seen yet (Hung).
  const latest = history[0];
  const latestStatus = latest ? chatStatus(latest) : null;
  const dot = unread.length > 0 ? "unread" : latestStatus ?? "none";
  const dotLabel = unread.length > 0 ? `, ${unread.length} new` : latestStatus ? `, latest chat: ${CHAT_STATUS[latestStatus]}` : "";

  const groups = [
    { label: "Today", list: history.filter((c) => isToday(c.updatedAt)) },
    { label: "Earlier", list: history.filter((c) => !isToday(c.updatedAt)) },
  ].filter((g) => g.list.length > 0);

  return (
    <>
      {/* The burger lives in the site header, left of the logo (user, 2026-12-16): icon only, opens and closes
          the list (dot = the most recent chat's status, red = an unread reply). The header gives it a slot (#nav-menu-slot, SiteLayout). */}
      {slot && createPortal(
        <button ref={toggle} type="button" className={s.sbToggle} onClick={() => {
          // Opening while the hero is scrolled away: bring it back into view, the list lives there.
          const band = card.current?.parentElement;
          if (!open && !overlay && band && band.getBoundingClientRect().bottom < 200) window.scrollTo({ top: 0, behavior: "smooth" });
          onToggle(!open);
        }}
          aria-expanded={open} aria-controls={id} aria-label={open ? "Close chat history" : `Chat history${dotLabel}`}
          title={open ? "Close chat history" : "Open chat history"}>
          <HistoryIcon size={20} />{latest && <span className={s.sbDot} data-status={dot} aria-hidden="true" />}
        </button>,
        slot,
      )}
      <aside ref={card} id={id} className={[s.sidebar, overlay && s.sidebarOverlay].filter(Boolean).join(" ")}
        data-chat-sidebar data-open={open || undefined} aria-label="Chat history" inert={!open}>
        {/* Stays in view (under the sticky header) while the hero scrolls. */}
        <div className={s.sbInner}>
        <div className={s.sbHead}>
          {overlay && (
            <button type="button" className={s.sbBurgerBtn} onClick={() => { onToggle(false); toggle.current?.focus(); }}
              aria-label="Close chat history" aria-expanded={open} aria-controls={id} title="Close">
              <XIcon size={20} />
            </button>
          )}
          <strong className={s.sbTitle}>Chat history</strong>
          {/* New chat: a small pen icon next to the title (mockup B), so the list starts straight away. */}
          <button type="button" className={s.sbNew} onClick={onNew} aria-label="New chat" title="New chat"><SquarePenIcon size={18} /></button>
        </div>
        <div className={s.sbScroll}>
          <div className={s.sbLine}>
          {history.length === 0 ? (
            <p className={s.sbEmpty}>No chats yet. Ask a question and it will show here, so you can come back to it.</p>
          ) : groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <p className={s.sbGroup}>{g.label}</p>
              <ul className={s.sbList}>
                {g.list.map((c) => {
                  const current = started && c.id === chatId;
                  const status = chatStatus(c);
                  const StatusIcon = status === "solved" ? CheckCircleIcon : status === "looking" ? ClockIcon : ChatIcon;
                  return (
                    <li key={c.id} className={s.sbRow} data-current={current || undefined} data-new={c.unread || undefined}>
                      <button type="button" className={s.sbItem} onClick={() => onPick(c.id)} title={c.title} aria-current={current || undefined}>
                        {/* Icon column first, so the statuses line up and can be scanned; empty while there's no status yet. */}
                        <span className={s.sbIcon} data-status={status ?? undefined} aria-hidden="true">{status && <StatusIcon size={16} />}</span>
                        <span className={s.sbItemText}>
                          <span className={s.sbItemTop}>
                            <span className={s.sbItemTitle}>{c.title}</span>
                            {c.unread && <span className={s.sbNewDot} aria-hidden="true" />}
                          </span>
                          {status && (
                            <span className={s.sbStatus}>
                              {CHAT_STATUS[status]}
                              {c.unread && <span className="sr-only">, new reply</span>}
                            </span>
                          )}
                        </span>
                      </button>
                      <button type="button" className={s.sbDelete} onClick={() => onDelete(c.id)}
                        aria-label={`Delete chat “${c.title}”`} title="Delete chat">
                        <XIcon size={14} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          </div>
        </div>
        <div className={s.sbFoot}>
          <p><LockIcon size={12} /><span>Saved on this device only. You won't see these chats in another browser.</span></p>
          {history.length > 0 && <button type="button" className={s.sbClear} onClick={onClear}>Clear all</button>}
        </div>
        </div>
      </aside>
      {overlay && open && <div className={s.sbScrim} aria-hidden="true" />}
    </>
  );
}
