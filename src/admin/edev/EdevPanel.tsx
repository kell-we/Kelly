import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { Button } from "@shared/components";
import { icons } from "../components/icons";
import { usePresent } from "../lib/motion";
import { suggestions } from "./answers";
import { ask, closeNotice, isAnswering, stopAnswer, useChat, useNoticeSeen, type Turn } from "./chats";
import { EdevIcon } from "./EdevIcon";
import type { EdevRequest } from "./request";
import s from "./EdevPanel.module.css";

interface EdevPanelProps {
  request: EdevRequest;
  /** Highlighted text, shown above the question box. A new `n` = highlighted again. */
  quote: { text: string; n: number } | null;
  onQuoteGone: () => void;
  /** Asked by "Explain" or "Write with eDev". It waits here until the demo card is closed and the last answer is done. */
  pending: { question: string; quote: string | null } | null;
  onPendingGone: () => void;
  onClose: () => void;
  /** Puts a message in the reply box. Not given when nobody can reply (solved, or only notes): then there's only Copy. */
  onUseInReply?: (text: string) => void;
}

/** The "Ask eDev" panel, in place of the right column. Answers come from askEdev.ts (through chats.ts). */
export function EdevPanel({ request, quote, onQuoteGone, pending, onPendingGone, onClose, onUseInReply }: EdevPanelProps) {
  const turns = useChat(request.id);
  const answering = isAnswering(turns);
  const noticeSeen = useNoticeSeen();
  const [question, setQuestion] = useState("");
  const panelRef = useRef<HTMLElement>(null);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const body = useStickToBottom();
  useFitScreen(panelRef);

  // Ready to type when it opens, and after highlighting text. If a question waits for the demo card: on "Got it".
  useEffect(() => {
    const gotIt = pending && !noticeSeen ? panelRef.current?.querySelector<HTMLElement>("[data-got-it]") : null;
    (gotIt ?? boxRef.current)?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote?.n, pending]);
  useEffect(() => {
    if (!pending) return;
    body.stick();
    if (!noticeSeen || answering) return;
    void ask(request.id, request, pending.question, pending.quote);
    onPendingGone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, noticeSeen, answering]);

  // Esc closes it, unless something on top of the page (a dialog, a menu) uses Esc first.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open], [role=menu]")) return;
      e.preventDefault();
      close.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // The question box grows with the text, up to 5 lines.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 112)}px`;
  }, [question]);

  function send(text: string, about: string | null) {
    if (answering || (!text.trim() && !about)) return;
    body.stick();
    if (pending) onPendingGone(); // their own question comes first
    void ask(request.id, request, text.trim(), about);
  }
  function submit() {
    if (answering || (!question.trim() && !quote)) return;
    send(question, quote?.text ?? pending?.quote ?? null);
    setQuestion("");
    if (quote) onQuoteGone();
  }
  function onKeyDown(e: ReactKeyboardEvent) {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    submit();
  }
  /** A clicked question or Stop goes away, so the keyboard goes back to the question box. */
  const focusBox = () => boxRef.current?.focus({ preventScroll: true });

  const last = turns.at(-1);
  return (
    <section ref={panelRef} className={s.panel} aria-labelledby="edev-title">
      <header className={s.head}>
        <span className={s.headIcon}><EdevIcon size={18} /></span>
        <h2 id="edev-title" className={s.title}>Ask eDev</h2>
        <span className={s.demo}>Demo</span>
        <button type="button" className={s.close} onClick={onClose} aria-label="Close Ask eDev" data-hint="Close" data-hint-key="Esc">{icons.close}</button>
      </header>

      <div ref={body.scrollRef} className={s.body} tabIndex={0} role="region" aria-label="Chat with eDev, scrollable">
        <div ref={body.innerRef} className={s.inner}>
          <Notice onGotIt={focusBox} />
          {turns.length === 0 && !pending && (
            <div className={s.empty}>
              <p className={s.hello}>What would you like to know about this request?</p>
              <Questions items={suggestions(request)} onPick={(q) => { send(q, null); focusBox(); }} />
            </div>
          )}
          {turns.map((t) => (
            <Answer key={t.id} turn={t} isLast={t === last} onAsk={(q) => { send(q, null); focusBox(); }} onUseInReply={onUseInReply} />
          ))}
          {pending && <div className={s.turn}><Asked question={pending.question} quote={pending.quote} /></div>}
        </div>
      </div>
      <p className="sr-only" role="status">
        {last && !answering ? [last.text, last.reply && `Reply you can send: ${last.reply}`, last.state === "stopped" && "Stopped."].filter(Boolean).join(" ") : answering ? "eDev is answering." : ""}
      </p>

      <footer className={s.foot}>
        <div className={s.ask}>
          {quote && (
            <div className={s.quote}>
              <p className={s.quoteText}><span className="sr-only">Highlighted text: </span>{quote.text}</p>
              <button type="button" className={s.quoteRemove} onClick={() => { onQuoteGone(); focusBox(); }} aria-label="Remove the highlighted text">{icons.close}</button>
            </div>
          )}
          <div className={s.askRow}>
            <textarea ref={boxRef} className={s.input} rows={1} maxLength={500} value={question} aria-label="Your question for eDev"
              placeholder={quote ? "Ask about this text…" : "Ask about this request…"}
              onChange={(e) => setQuestion(e.target.value)} onKeyDown={onKeyDown} />
            {answering ? (
              <button type="button" className={s.stop} onClick={() => { stopAnswer(request.id); focusBox(); }}><span className={s.stopSquare} aria-hidden="true" />Stop</button>
            ) : (
              <button type="button" className={s.send} onClick={submit} disabled={!question.trim() && !quote} aria-label="Ask">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
              </button>
            )}
          </div>
        </div>
        <p className={s.check}>Check every answer before you send it.</p>
      </footer>
    </section>
  );
}

/** "This is a demo": part of the panel, not a pop-up. Once per sign-in (chats.ts). */
function Notice({ onGotIt }: { onGotIt: () => void }) {
  const seen = useNoticeSeen();
  const { item, leaving } = usePresent(!seen, 200);
  if (!item) return null;
  return (
    <section className={`${s.notice} ${leaving ? s.noticeLeaving : ""}`} aria-labelledby="edev-notice" inert={leaving}>
      <div className={s.noticeIn}>
        <div className={s.noticeCard}>
          <span className={s.noticeIcon}><EdevIcon size={18} /></span>
          <div>
            <h3 id="edev-notice" className={s.noticeTitle}>This is a demo</h3>
            <p className={s.noticeText}>Answers are samples. The real eDev would use Claude and know all our products.</p>
            <Button variant="secondary" className={s.gotIt} data-got-it onClick={() => { closeNotice(); onGotIt(); }}>Got it</Button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Questions({ items, onPick }: { items: string[]; onPick: (q: string) => void }) {
  return (
    <ul className={s.questions}>
      {items.map((q) => <li key={q}><button type="button" className={s.question} onClick={() => onPick(q)}>{q}</button></li>)}
    </ul>
  );
}

function Asked({ question, quote }: { question: string; quote: string | null }) {
  return (
    <div className={s.asked}>
      {quote && <p className={s.askedQuote}>{quote}</p>}
      <p><span className="sr-only">You asked: </span>{question || "Explain this"}</p>
    </div>
  );
}

function Answer({ turn: t, isLast, onAsk, onUseInReply }: { turn: Turn; isLast: boolean; onAsk: (q: string) => void; onUseInReply?: (text: string) => void }) {
  const typing = t.state === "typing";
  const vi = t.memory?.lang === "vi" ? "vi" : undefined;
  return (
    <article className={s.turn}>
      <Asked question={t.question} quote={t.quote} />
      <Steps turn={t} />
      {t.text && <p className={s.text} lang={vi}><Typed text={t.text} from={t.textFrom} on={typing && !t.reply} /></p>}
      {t.reply && (
        <section className={s.reply} aria-label="Reply you can send">
          <h3 className={s.replyTitle}>Reply you can send</h3>
          <p className={s.replyText} lang={vi}><Typed text={t.reply} from={t.replyFrom} on={typing} /></p>
          {t.state === "done" && (
            <div className={s.replyActions}>
              {onUseInReply && <UseButton onUse={() => onUseInReply(t.reply)} />}
              <CopyButton text={t.reply} />
            </div>
          )}
        </section>
      )}
      {t.state === "stopped" && <p className={s.stopped}>Stopped</p>}
      {t.state === "failed" && <p className={s.text}>Sorry, I couldn't finish that. Please ask again.</p>}
      {isLast && t.state === "done" && t.buttons.length > 0 && <Questions items={t.buttons} onPick={onAsk} />}
      {isLast && t.state === "done" && t.followUps.length > 0 && (
        <div className={s.followUps} role="group" aria-label="Follow-up questions">
          {t.followUps.map((q) => <button key={q} type="button" className={s.followUp} onClick={() => onAsk(q)}>{q}</button>)}
        </div>
      )}
    </article>
  );
}

/** Only the newest words fade in. */
function Typed({ text, from, on }: { text: string; from: number; on: boolean }) {
  return on ? <>{text.slice(0, from)}<span key={from} className={s.fresh}>{text.slice(from)}</span></> : <>{text}</>;
}

/** The step cards: a finished one gets a tick, shrinks and tucks behind the next. Then one line, "Done in 3s". */
function Steps({ turn: t }: { turn: Turn }) {
  if (t.state === "steps") {
    return (
      <div className={s.steps} aria-hidden="true">
        {t.steps.map((label, i) => {
          const behind = t.steps.length - 1 - i;
          return (
            <div key={label} className={s.stepIn} style={{ zIndex: i }}>
              <div className={`${s.step} ${behind ? s.stepDone : ""}`} style={{ transform: `translateY(${behind * -7}px) scale(${1 - behind * 0.05})` }}>
                <span className={s.stepIcon}>{behind ? <Tick /> : <span className={s.dots}><i /><i /><i /></span>}</span>
                {label}
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  return t.seconds === null ? null : <p className={s.done}><Tick />Done in {t.seconds}s</p>;
}
const Tick = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className={s.tick} d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);

/** The main button. "Added" for 2 seconds after a click, and then a second click doesn't add it twice. */
function UseButton({ onUse }: { onUse: () => void }) {
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!added) return;
    const t = window.setTimeout(() => setAdded(false), 2000);
    return () => window.clearTimeout(t);
  }, [added]);
  return (
    <Button className={`${s.small} ${s.use}`} onClick={() => { if (!added) { setAdded(true); onUse(); } }}>
      <span className={s.useLabel} aria-live="polite">{added ? <><Tick />Added</> : "Use in reply"}</span>
    </Button>
  );
}

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const t = window.setTimeout(() => setState("idle"), 1600);
    return () => window.clearTimeout(t);
  }, [state]);
  return (
    <Button variant="secondary" className={s.small} onClick={() => { navigator.clipboard?.writeText(text).then(() => setState("copied"), () => setState("failed")) ?? setState("failed"); }}>
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : "Copy"}</span>
    </Button>
  );
}

/** Follows the newest text, unless the person has scrolled up. */
function useStickToBottom() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useEffect(() => {
    const box = scrollRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;
    const toEnd = () => { if (following.current) box.scrollTop = box.scrollHeight; };
    let lastTop = 0;
    const onScroll = () => {
      const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 24;
      if (box.scrollTop < lastTop && !atEnd) following.current = false;
      else if (atEnd) following.current = true;
      lastTop = box.scrollTop;
    };
    box.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(toEnd);
    ro.observe(inner);
    ro.observe(box);
    return () => { box.removeEventListener("scroll", onScroll); ro.disconnect(); };
  }, []);
  return { scrollRef, innerRef, stick: () => { following.current = true; } };
}

/**
 * Wide screens: the panel ends where the reply box ends, so the question box is always on screen.
 * Narrow screens: it lies over the page (EdevPanel.module.css), so CSS sets the height.
 */
function useFitScreen(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const fit = () => {
      const panel = ref.current;
      const column = panel?.parentElement?.previousElementSibling;
      if (!panel || !column) return;
      if (window.innerWidth < 1000) { panel.style.height = ""; return; }
      const top = Math.max(panel.parentElement!.getBoundingClientRect().top, 80);
      const height = Math.max(420, Math.min(window.innerHeight - 16, column.getBoundingClientRect().bottom) - top);
      panel.style.height = `${Math.round(height)}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    const column = ref.current?.parentElement?.previousElementSibling;
    if (column) ro.observe(column);
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); window.removeEventListener("scroll", fit); };
  }, [ref]);
}
