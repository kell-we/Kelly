import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ChatPanel } from "./ChatPanel";
import s from "./ChatPanel.module.css";

/** What a page hands to the chat when it opens it. */
export interface ChatStart {
  /** D1/D2 "Ask": the customer's question, sent as the first message. */
  question?: string;
  /** D2 "Ask about …": topic already chosen, so the A4 chips are skipped. */
  serviceName?: string;
  /** D3 "No, ask the assistant": the article they already read. */
  readArticleTitle?: string;
}

/** A ChatStart plus a counter, so the panel can tell a new hand-over from the one it already handled. */
export type ChatRequest = ChatStart & { seq: number };

interface ChatApi {
  open: (start?: ChatStart) => void;
  close: () => void;
  isOpen: boolean;
  /** The chat button's bot has its eyes closed: for 2 s after the chat closes (not when it opens). */
  launcherEyesClosed: boolean;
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
  const [request, setRequest] = useState<ChatRequest | null>(null); // null = not built yet (see the prepare effect)
  const [isOpen, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [eyesClosed, setEyesClosed] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const openTimer = useRef(0);
  const isOpenRef = useRef(false);
  isOpenRef.current = isOpen;
  const closeTimer = useRef(0);
  const seq = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);

  // Opening: the window unfolds straight out of the chat button's bot (bubbleOpen), eyes open. If the chat is
  // already open (or closing), it just takes the new question.
  const open = useCallback((st: ChatStart = {}) => {
    clearTimeout(closeTimer.current);
    clearTimeout(openTimer.current);
    setClosing(false);
    if (!isOpenRef.current) opener.current = document.activeElement as HTMLElement | null;
    setEyesClosed(false);
    setRequest({ ...st, seq: ++seq.current });
    setOpen(true);
  }, []);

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

  // Build the chat window ahead of time, hidden, once the page has settled (after the intro animation), so the
  // first open doesn't have to build it while the bubble is growing: that dropped a frame or two right at the
  // start. seq 0 = prepared only; the panel ignores it, and the first real open (seq 1) starts the chat as before.
  useEffect(() => {
    let idle = 0;
    const timer = window.setTimeout(() => {
      const prepare = () => setRequest((r) => r ?? { seq: 0 });
      if ("requestIdleCallback" in window) idle = requestIdleCallback(prepare, { timeout: 2000 });
      else prepare();
    }, 3000);
    return () => { clearTimeout(timer); if (idle) cancelIdleCallback(idle); };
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
    <Ctx.Provider value={{ open, close, isOpen, launcherEyesClosed: eyesClosed }}>
      {children}
      {/* Soft dim behind the chat so it stands out from the page. Clicking (or tapping) it only closes the chat:
          it covers the page, so the click never reaches a link or button underneath. The page still scrolls. */}
      {isOpen && <div className={[s.scrim, closing && s.scrimOut].filter(Boolean).join(" ")} aria-hidden="true" onClick={close} />}
      {request && <ChatPanel ref={panel} request={request} open={isOpen} closing={closing} onClose={close} onClosed={finishClose} />}
    </Ctx.Provider>
  );
}
