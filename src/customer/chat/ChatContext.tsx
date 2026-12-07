import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Button, ChatLog, ChatMessage } from "@shared/components";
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

interface ChatApi {
  open: (start?: ChatStart) => void;
  close: () => void;
  isOpen: boolean;
}

const Ctx = createContext<ChatApi | null>(null);

export function useChat(): ChatApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useChat must be used inside <ChatProvider>");
  return c;
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const [start, setStart] = useState<ChatStart | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const open = useCallback((st: ChatStart = {}) => {
    opener.current = document.activeElement as HTMLElement | null;
    setStart(st);
  }, []);
  const close = useCallback(() => {
    setStart(null);
    // Give focus back to the button that opened the chat.
    requestAnimationFrame(() => opener.current?.focus());
  }, []);

  return (
    <Ctx.Provider value={{ open, close, isOpen: start !== null }}>
      {children}
      {start && <ChatPanel start={start} onClose={close} />}
    </Ctx.Provider>
  );
}

/**
 * PLACEHOLDER chat panel. The real chat (wireframes A1–A9 desktop, B0–B4 mobile) is built next
 * and replaces this. It already receives what the website pages hand over.
 */
function ChatPanel({ start, onClose }: { start: ChatStart; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handedOver = [
    start.question && `Question: “${start.question}”`,
    start.serviceName && `Topic: ${start.serviceName} (skips the topic chips)`,
    start.readArticleTitle && `Already read: “${start.readArticleTitle}”`,
  ].filter(Boolean);

  return (
    <div ref={panel} className={s.panel} role="dialog" aria-labelledby="chat-title" tabIndex={-1}>
      <div className={s.head}>
        <h2 id="chat-title" className={s.title}>Chat with us</h2>
        <button type="button" className={s.close} onClick={onClose} aria-label="Close chat">×</button>
      </div>
      <div className={s.body}>
        <ChatLog>
          {start.readArticleTitle && <ChatMessage from="customer">I read: {start.readArticleTitle}</ChatMessage>}
          {start.question && <ChatMessage from="customer">{start.question}</ChatMessage>}
          <ChatMessage from="bot">
            Hi! What's your email? We use it to find your account and reply.
          </ChatMessage>
        </ChatLog>
        <div className={s.placeholder}>
          <strong>Placeholder.</strong> The full chat (A1–A9, B0–B4) is built next.
          {handedOver.length > 0 && (
            <>
              {" "}This page handed over:
              <ul>{handedOver.map((h) => <li key={h as string}>{h}</li>)}</ul>
            </>
          )}
        </div>
      </div>
      <div className={s.foot}>
        <Button variant="secondary" onClick={onClose} fullWidth>Close</Button>
      </div>
    </div>
  );
}
