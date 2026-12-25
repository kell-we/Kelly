import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useChatEngine, type ChatEngine, type ChatStart } from "./engine";

export type { ChatStart } from "./engine";

/** The big chat on Help home (HeroChat) while it's on the page. */
interface InlineChat { el: HTMLElement; focus: () => void }

interface ChatApi {
  /** Opens the chat: the big one on Help home (other pages go to Help home first). */
  open: (start?: ChatStart) => void;
  close: () => void;
  isOpen: boolean;
  /** The chat button's bot has its eyes closed: for 2 s after the chat closes (not when it opens). */
  launcherEyesClosed: boolean;
  /** The conversation, shared by both chat views. */
  engine: ChatEngine;
  /** HeroChat registers itself here (null when it leaves the page). */
  setInline: (c: InlineChat | null) => void;
  /** The big chat is on screen: the floating chat button hides. */
  inlineVisible: boolean;
  setInlineVisible: (v: boolean) => void;
}

const Ctx = createContext<ChatApi | null>(null);

export function useChat(): ChatApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useChat must be used inside <ChatProvider>");
  return c;
}

const MORPH_MS = 480; // the bubble morph (bubbleOpen / bubbleClose)
const CLOSE_MS = MORPH_MS; // closing = the morph backwards, starting straight away
const EYES_SHUT_MS = 2000; // after closing, the chat button's bot keeps its eyes shut this long, then opens them

/**
 * Owns the chat window. Once opened, the panel stays mounted (just hidden) so closing it, on purpose or by
 * clicking outside, never loses the conversation: opening it again shows the same chat, like Intercom.
 */
export function ChatProvider({ children }: { children: ReactNode }) {
  const engine = useChatEngine();
  const inline = useRef<InlineChat | null>(null);
  const [inlineVisible, setInlineVisible] = useState(false);
  // Tell the conversation whether it's really on screen, so replies that arrive meanwhile get the unread dot.
  const { setViewing } = engine;
  useEffect(() => {
    const update = () => setViewing(inlineVisible && !document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, [inlineVisible, setViewing]);
  const navigate = useNavigate();
  const location = useLocation();
  const pendingFocus = useRef(false); // a page asked to open the chat: focus the big chat once it's on the page
  const setInline = useCallback((c: InlineChat | null) => {
    inline.current = c;
    if (!c) { setInlineVisible(false); return; }
    if (pendingFocus.current) { pendingFocus.current = false; requestAnimationFrame(() => c.focus()); }
  }, []);
  const [isOpen, setOpen] = useState(false);
  const [, setClosing] = useState(false);
  const [eyesClosed, setEyesClosed] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const openTimer = useRef(0);
  const isOpenRef = useRef(false);
  isOpenRef.current = isOpen;
  const closeTimer = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);

  // Opening: the window unfolds straight out of the chat button's bot (bubbleOpen), eyes open. If the chat is
  // already open (or closing), it just takes the new question.
  const open = useCallback((st: ChatStart = {}) => {
    // Help home: the big chat is the chat. Scroll to it and hand it the question instead of opening a window.
    const big = inline.current;
    if (big && big.el.isConnected) {
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      engine.start(st);
      big.focus();
      return;
    }
    // Other pages: no floating chat on the Support Center (HiDY floats only on the other Ecomdy websites).
    // Hand the question to the chat, then go to Help home, where the big chat picks it up (see setInline).
    engine.start(st);
    pendingFocus.current = true;
    if (location.pathname !== "/help") navigate("/help");
  }, [engine, navigate, location.pathname]);

  const close = useCallback(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    clearTimeout(openTimer.current);
    if (!isOpenRef.current) { setEyesClosed(false); return; } // closed before it had opened
    setClosing(true);
    clearTimeout(closeTimer.current);
    // Normally the panel calls finishClose when its closing animation has reached the bot's shape (onClosed);
    // this timer is only a fallback, a little after it should have finished.
    closeTimer.current = window.setTimeout(finishClose, reduced ? 0 : CLOSE_MS + 400);
  }, []);

  // The window has shrunk into the bot: swap it for the chat button, which keeps its eyes shut for 2 s, then
  // opens them.
  const finishClose = useCallback(() => {
    if (!isOpenRef.current) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    clearTimeout(closeTimer.current);
    setOpen(false);
    setClosing(false);
    setEyesClosed(true);
    openTimer.current = window.setTimeout(() => setEyesClosed(false), reduced ? 0 : EYES_SHUT_MS);
    restoreFocus.current = true; // see the effect below
  }, []);

  // Once the chat has closed and the chat button is back on the page: give focus back to what opened the chat,
  // unless the click outside already moved it somewhere. Opened from the chat button: that button left the page
  // while the chat was open, so focus the one that's back.
  useEffect(() => {
    if (isOpen || !restoreFocus.current) return;
    restoreFocus.current = false;
    const active = document.activeElement;
    // Still on something in the (now hidden) chat, or nowhere: focus has to come back out.
    if (active && active !== document.body && !panel.current?.contains(active)) return;
    const o = opener.current;
    const target = o && o.isConnected && o !== document.body ? o : document.querySelector<HTMLElement>("[data-chat-launcher]");
    target?.focus({ preventScroll: true });
  }, [isOpen]);

  return (
    <Ctx.Provider value={{ open, close, isOpen, launcherEyesClosed: eyesClosed, engine, setInline, inlineVisible, setInlineVisible }}>
      {children}
    </Ctx.Provider>
  );
}
