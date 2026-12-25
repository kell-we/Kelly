import { useEffect, useId, useLayoutEffect, useRef, type Ref } from "react";
import { ArrowRightIcon, SearchIcon, SquarePenIcon, WifiOffIcon, XIcon } from "../components/Icons";
import { BotAvatar } from "../components/BotAvatar";
import { useFlowBorder } from "../lib/useFlowBorder";
import { bubbleClose, bubbleOpen, warmBubble } from "./bubbleOpen";
import type { ChatEngine } from "./engine";
import { Composer, MessageLog } from "./ChatLog";
import s from "./ChatPanel.module.css";
import { ASSISTANT_NAME } from "../brand";

/** The chat's ring colours as a ramp: light electric blue → soft indigo → soft Ecomdy red (lighter tints of the
 *  bot's colours, to suit the light theme), so the border mixes blue and red. In "radiate" mode patches of the
 *  border shift between them in different places instead of travelling round. */
const CHAT_FLOW = ["#7aa7ff", "#7279f2", "#ff6b8f"];

/*
 * The floating chat window (every page except Help home, where the big chat in the hero is the chat).
 * The conversation itself lives in engine.ts and is shared with the big chat, so both show the same chat.
 */

interface PanelProps {
  ref: Ref<HTMLDivElement>;
  engine: ChatEngine;
  open: boolean;
  closing: boolean;
  onClose: () => void;
  /** Closing animation finished (the window has shrunk into the bot's shape): swap it for the chat button. */
  onClosed: () => void;
}

export function ChatPanel({ ref, engine, open, closing, onClose, onClosed }: PanelProps) {
  const uid = useId();
  const box = useRef<HTMLDivElement | null>(null);
  const flowRing = useRef<HTMLSpanElement>(null);
  const flowGlow = useRef<HTMLSpanElement>(null);
  useFlowBorder(box, [flowRing, flowGlow], CHAT_FLOW, 3000, "radiate"); // pauses by itself while the panel is hidden
  // Opening: a small bubble at the chat button slowly unfolds into the window (see bubbleOpen). Layout effect,
  // so the first frame on screen is already the bubble.
  const tint = useRef<HTMLSpanElement>(null);
  const botTint = useRef<HTMLSpanElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!open || !box.current) return;
    return bubbleOpen({ panel: box.current, tint: tint.current, botTint: botTint.current, face: face.current, ring: flowRing.current, glow: flowGlow.current }, 480);
  }, [open]);
  // Built ahead of time (hidden): make the opening shapes too while the page is idle, so the first open only
  // plays them.
  useEffect(() => {
    if (open || !box.current) return;
    const el = box.current;
    const run = () => warmBubble(el);
    if (typeof requestIdleCallback === "function") { const id = requestIdleCallback(run, { timeout: 2000 }); return () => cancelIdleCallback(id); }
    const t = window.setTimeout(run, 200);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, when built
  // Closing: the same morph backwards (ChatProvider hides the panel once it has finished, CLOSE_MS).
  useLayoutEffect(() => {
    if (!closing || !box.current) return;
    return bubbleClose({ panel: box.current, tint: tint.current, botTint: botTint.current, face: face.current, ring: flowRing.current, glow: flowGlow.current }, 480, onClosed);
  }, [closing]);
  // The panel's element goes to both the parent's ref and our own.
  const setRef = (el: HTMLDivElement | null) => {
    box.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) (ref as { current: HTMLDivElement | null }).current = el;
  };
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const { items, typing, step, online, suggestions } = engine;

  useEffect(() => {
    if (open && !closing) input.current?.focus({ preventScroll: true });
  }, [open, closing]);

  useLayoutEffect(() => {
    const el = scroller.current;
    // Until the customer types anything, keep the welcome screen in view from the top.
    if (el) el.scrollTo({ top: items.length > 0 ? el.scrollHeight : 0, behavior: items.length > 1 ? "smooth" : "auto" });
  }, [items, typing, step, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const started = items.length > 0;
  const closeOnPhone = () => { if (matchMedia("(max-width: 767px)").matches) onClose(); };

  return (
    <div
      ref={setRef}
      className={[s.panel, closing && s.closing].filter(Boolean).join(" ")}
      role="dialog"
      aria-labelledby={`${uid}-title`}
      hidden={!open}
    >
      <span ref={flowGlow} className={s.flowGlow} aria-hidden="true" />
      <span ref={flowRing} className={s.flowRing} aria-hidden="true" />
      <span ref={tint} className={s.bubbleTint} aria-hidden="true" />
      <span ref={botTint} className={`${s.bubbleTint} ${s.bubbleBot}`} aria-hidden="true" />
      {/* The bot itself, exactly where (and as) the chat button's bot sits, resting: the bubble turns into it
          as the chat closes, and grows out of it as the chat opens (bubbleOpen.ts fades it). */}
      <span ref={face} className={s.bubbleFace} aria-hidden="true"><BotAvatar size={68} resting eyesClosed={closing} /></span>
      <header className={s.head}>
        <span className={s.avatar}><BotAvatar size={42} /><span className={s.onlineDot} aria-hidden="true" /></span>
        <span className={s.headText}>
          <h2 id={`${uid}-title`} className={s.title}>{ASSISTANT_NAME}</h2>
          <span className={s.status}>
            {step === "handed" ? "Looking into it" : "Online · Ecomdy Support"}
          </span>
        </span>
        {started && (
          <button type="button" className={s.iconBtn} onClick={() => { engine.newChat(); input.current?.focus(); }} aria-label="Start a new chat" title="Start a new chat">
            <SquarePenIcon size={18} />
          </button>
        )}
        <button type="button" className={s.iconBtn} onClick={onClose} aria-label="Close chat" title="Close (Esc)">
          <XIcon size={20} />
        </button>
      </header>

      {!online && (
        <p className={s.offline} role="status"><WifiOffIcon size={16} /> You're offline. Messages send when you're back.</p>
      )}

      <div ref={scroller} className={s.body}>
        <div className={s.intro}>
          <BotAvatar size={84} glow className={s.introBot} />
          <p className={s.introTitle}>Hi, I'm {ASSISTANT_NAME}.<br />How can we help?</p>
        </div>

        {!started && suggestions.length > 0 && (
          <div className={s.suggest}>
            <p className={s.suggestLabel}>FAQ</p>
            <ul>
              {suggestions.slice(0, 3).map((q) => (
                <li key={q}>
                  <button type="button" className={s.suggestBtn} onClick={() => engine.send(q)}>
                    <SearchIcon size={16} /><span>{q}</span><ArrowRightIcon size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <MessageLog engine={engine} onArticle={closeOnPhone} />
      </div>

      <Composer engine={engine} inputRef={input} variant="panel" />
    </div>
  );
}
