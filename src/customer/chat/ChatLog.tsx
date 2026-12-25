import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { Link } from "react-router-dom";
import { AlertIcon, ArrowUpIcon, CheckCircleIcon, ChevronRightIcon, ClockIcon, FileTextIcon } from "../components/Icons";
import { REPLY_TIME, type ChatEngine, type Item, type RatingStars } from "./engine";
import { AppealCard, AppealForm, FileList, FilePicker } from "./AppealParts";
import type { PickedFile } from "./appeal";
import a from "./AppealParts.module.css";
import s from "./ChatPanel.module.css";
import h from "./ChatLog.module.css";
import { ASSISTANT_NAME } from "../brand";

/** The conversation: messages, the waiting card, typing dots and the quick replies under the last message. */
export function MessageLog({ engine, onArticle, wide }: { engine: ChatEngine; onArticle?: () => void; wide?: boolean }) {
  const { items, typing, step } = engine;
  const lastMsg = [...items].reverse().find((it) => it.kind === "msg");
  const lastItem = items[items.length - 1];
  // Once the chat ends with a rating, the "Ask something else" button moves under the rating (the end of the chat).
  const endsWithRating = lastItem?.kind === "rating";
  return (
    <ol className={[s.log, wide && h.wideLog].filter(Boolean).join(" ")} role="log" aria-live="polite" aria-label="Conversation">
      {items.map((it, i) => {
        if (it.kind === "event") {
          return (
            <li key={it.id} className={`${s.event} ${s.eventSolved} ${h.fullRow}`}>
              <span><CheckCircleIcon size={14} /> {it.text}</span>
            </li>
          );
        }
        if (it.kind === "rating") {
          return (
            <li key={it.id} className={`${h.ratingRow} ${h.fullRow}`}>
              <RatingTray item={it} engine={engine} />
              {/* An unblocked appeal ends at the rating: no "Ask a question" (user, 2026-12-24). The message box still works. */}
              {it === lastItem && it.done && !typing && step !== "appealDecided" && <QuickReplies engine={engine} step={step} />}
            </li>
          );
        }
        if (it.kind === "waiting") {
          // Same look as the status in the chat history: amber icon, quiet words. Full-width box (user, 2026-12-24).
          // No "saved on this device" here: the email question just above already says it.
          return (
            <li key={it.id} className={`${s.waiting} ${h.fullRow}`}>
              <span className={s.waitingIcon} aria-hidden="true"><ClockIcon size={16} /></span>
              <span>
                <strong>Looking into it</strong>
                <span>
                  I usually reply in {REPLY_TIME}.{it.email && ` I'll email ${it.email} too.`}
                </span>
              </span>
            </li>
          );
        }
        if (it.kind === "appealForm") {
          return <li key={it.id} className={h.fullRow}><AppealForm engine={engine} itemId={it.id} accountId={it.accountId} /></li>;
        }
        if (it.kind === "appeal") {
          return <li key={it.id} className={h.fullRow}><AppealCard appeal={it.appeal} /></li>;
        }
        const prev = items[i - 1];
        // Team replies look the same as automatic ones (one voice for the customer).
        const side = it.from === "customer" ? "customer" : "bot";
        const prevSide = prev && prev.kind === "msg" ? (prev.from === "customer" ? "customer" : "bot") : null;
        return (
          <li key={it.id} className={[s.msg, s[side], prevSide !== side && s.runStart].filter(Boolean).join(" ")}>
            <div className={s.bubble}>{it.text}{it.files && <SentFiles names={it.files} />}</div>
            {it.articles && it.articles.length > 0 && (
              <ul className={s.articles} aria-label="Help articles">
                {it.articles.map((art) => (
                  <li key={art.id}>
                    <Link to={`/help/articles/${art.slug}`} className={s.article} onClick={onArticle}>
                      <FileTextIcon size={16} />
                      <span>{art.title}</span>
                      <ChevronRightIcon size={16} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {it.failed && (
              <span className={s.failed} role="alert">
                ⚠ Not sent. <button type="button" onClick={() => engine.retry(it.id)}>Try again</button>
              </span>
            )}
            {it === lastMsg && !typing && !endsWithRating && !waitsForWords(it, step) && <QuickReplies engine={engine} step={step} />}
          </li>
        );
      })}
      {typing && (
        <li className={`${s.msg} ${s.bot}`}>
          <span className={s.typing} aria-label={`${ASSISTANT_NAME} is typing`}><i /><i /><i /></span>
        </li>
      )}
    </ol>
  );
}

function SentFiles({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return <ul className={a.sentFiles}>{names.map((n, i) => <li key={i}><FileTextIcon size={14} />{n}</li>)}</ul>;
}

/**
 * "That fixed it / I still need help" (and "Ask a question") only go under an answer (Hung, 2026-12-24): not under the
 * customer's own message, and not when we've just asked them something.
 */
function waitsForWords(it: Extract<Item, { kind: "msg" }>, step: ChatEngine["step"]): boolean {
  if (step !== "answered" && step !== "teamReplied" && step !== "appealDecided") return false;
  return it.from === "customer" || (!it.articles?.length && it.text.trim().endsWith("?"));
}

const WORDS = ["Poor", "Fair", "Okay", "Great", "Excellent"] as const;

/**
 * End-of-chat rating, option D4 (user, 2026-12-16): "How helpful was this chat?", five stars in a rounded tray,
 * a word tag that follows the pointer (Poor · Fair · Okay · Great · Excellent). 4–5 stars: thanks straight away.
 * 1–3 stars: an optional "What could we do better?" box with Skip / Send (stars can still change). Once rated,
 * the tray stays as a read-only summary: light blue, without the word (user, 2026-12-24). Keyboard: the stars are a radio group (arrow keys move, Enter/Space picks).
 */
function RatingTray({ item, engine }: { item: Extract<Item, { kind: "rating" }>; engine: ChatEngine }) {
  const [hover, setHover] = useState<number | null>(null);
  const [comment, setComment] = useState(item.comment ?? "");
  const uid = useId();
  const shown = hover ?? item.stars ?? 0;
  const asking = !item.done && item.stars !== null && item.stars <= 3;

  const pick = (n: RatingStars) => {
    if (item.done) return;
    if (n >= 4) engine.rate(item.id, n, null, true);
    else engine.rate(item.id, n, comment || null, false);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (item.done) return;
    const cur = item.stars ?? 0;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); const n = Math.min(5, cur + 1) as RatingStars; pick(n); focusStar(e.currentTarget, n); }
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); const n = Math.max(1, cur - 1) as RatingStars; pick(n); focusStar(e.currentTarget, n); }
  };

  return (
    <div className={[h.rating, item.done && h.ratingDone].filter(Boolean).join(" ")}>
      <p className={h.ratingQ} id={`${uid}-q`}>{item.done ? "Thanks for your rating" : "How helpful was this chat?"}</p>
      <div className={h.tray} role="radiogroup" aria-labelledby={`${uid}-q`} aria-disabled={item.done || undefined}
        onKeyDown={onKey} onMouseLeave={() => setHover(null)}>
        {([1, 2, 3, 4, 5] as RatingStars[]).map((n) => (
          <button key={n} type="button" role="radio" aria-checked={item.stars === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}: ${WORDS[n - 1]}`}
            tabIndex={item.done ? -1 : (item.stars ?? 1) === n ? 0 : -1}
            className={[h.star, n <= shown && h.starOn, hover === n && h.starHover].filter(Boolean).join(" ")}
            onMouseEnter={() => !item.done && setHover(n)} onClick={() => pick(n)} disabled={item.done}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.83 5.73 6.32.92-4.57 4.46 1.08 6.3L12 17.24l-5.66 2.97 1.08-6.3L2.85 9.45l6.32-.92z" /></svg>
          </button>
        ))}
      </div>
      {!item.done && (
        <span className={[h.word, shown === 0 && h.wordEmpty].filter(Boolean).join(" ")} aria-live="polite">
          {shown > 0 ? WORDS[shown - 1] : "Tap a star"}
        </span>
      )}
      {asking && (
        <div className={h.ratingMore}>
          <label htmlFor={`${uid}-c`} className="sr-only">What could we do better? (optional)</label>
          <textarea id={`${uid}-c`} className={h.ratingText} rows={3} maxLength={1000} value={comment}
            onChange={(e) => setComment(e.target.value)} placeholder="What could we do better? (optional)" />
          <div className={h.ratingBtns}>
            <button type="button" className={s.replySecondary} onClick={() => engine.rate(item.id, item.stars!, null, true)}>Skip</button>
            <button type="button" className={s.replyPrimary} onClick={() => engine.rate(item.id, item.stars!, comment.trim() || null, true)}>Send</button>
          </div>
        </div>
      )}
    </div>
  );
}
function focusStar(group: HTMLElement, n: number) {
  requestAnimationFrame(() => group.querySelectorAll<HTMLButtonElement>("button")[n - 1]?.focus());
}

function QuickReplies({ engine, step }: { engine: ChatEngine; step: ChatEngine["step"] }) {
  if (step === "answered" || step === "teamReplied") {
    return (
      <div className={s.replies}>
        <button type="button" className={s.replySecondary} onClick={engine.solved}>That fixed it</button>
        <button type="button" className={s.replyPrimary} onClick={engine.stillNeedHelp}>I still need help</button>
      </div>
    );
  }
  if (step === "appealOffer") {
    return (
      <div className={s.replies}>
        <button type="button" className={s.replyPrimary} onClick={engine.startAppeal}>Start appeal</button>
        <Link to="/help/articles/how-to-appeal-a-block" className={`${s.replySecondary} ${s.replyLink}`}>Read how it works</Link>
      </div>
    );
  }
  if (step === "appealDecided") {
    return (
      <div className={s.replies}>
        <button type="button" className={s.replySecondary} onClick={engine.askAboutAppeal}>Ask a question</button>
      </div>
    );
  }
  if (step === "email") {
    return (
      <div className={s.replies}>
        <button type="button" className={s.replySecondary} onClick={engine.skipEmail}>Skip, I'll check back here</button>
      </div>
    );
  }
  if (step === "solved") {
    return (
      <div className={s.replies}>
        <button type="button" className={s.replySecondary} onClick={engine.askSomethingElse}>Ask something else</button>
      </div>
    );
  }
  return null;
}

interface ComposerProps {
  engine: ChatEngine;
  inputRef?: Ref<HTMLTextAreaElement>;
  /** "panel": the floating chat window. "hero": the big chat on Help home (two rows, bigger text). */
  variant: "panel" | "hero";
  /** Hero only: small status shown bottom left, next to the send button. */
  status?: ReactNode;
  /** Hero only: the welcome screen's placeholder (before the first message). */
  welcome?: boolean;
  /** Hero welcome only: example questions typed out one after another as the placeholder. */
  examples?: string[];
}

/**
 * Types example questions into the placeholder, one after another (types, holds, clears, next), so people see
 * what they can ask. Reduced motion: just the first example, still. Stops while the box has text in it.
 */
function useTypedExamples(examples: string[] | undefined, active: boolean): string | null {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    if (!examples?.length || !active) { setText(null); return; }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setText(examples[0]); return; }
    let i = 0, n = 0, phase: "type" | "hold" | "clear" = "type", timer = 0;
    const tick = () => {
      const full = examples[i % examples.length];
      if (phase === "type") {
        n++; setText(full.slice(0, n));
        if (n >= full.length) { phase = "hold"; timer = window.setTimeout(tick, 2200); return; }
        timer = window.setTimeout(tick, 45);
      } else if (phase === "hold") {
        phase = "clear"; timer = window.setTimeout(tick, 20);
      } else {
        n = Math.max(0, n - 3); setText(full.slice(0, n));
        if (n === 0) { phase = "type"; i++; timer = window.setTimeout(tick, 400); return; }
        timer = window.setTimeout(tick, 20);
      }
    };
    timer = window.setTimeout(tick, 600);
    return () => clearTimeout(timer);
  }, [examples, active]);
  return text;
}

/** Message box. Enter sends, Shift+Enter adds a line. In the email step it takes an (optional) email. */
export function Composer({ engine, inputRef, variant, status, welcome, examples }: ComposerProps) {
  const uid = useId();
  const [draft, setDraft] = useState("");
  // What's typed stays with its chat: switching chat never carries it along (null = the welcome screen).
  const drafts = useRef(new Map<string | null, string>());
  const sentFirst = useRef(false);
  const [forChat, setForChat] = useState(engine.chatId);
  // Hero: the first message is sent inside the open-chat animation, so the box keeps the typed text until
  // that animation has taken its "before" picture (otherwise the text vanished first, then a pause, then the
  // morph: a visible jerk). It's cleared here, in the same render that switches the box to the chat.
  if (forChat !== engine.chatId) {
    drafts.current.set(forChat, sentFirst.current ? "" : draft);
    setForChat(engine.chatId);
    setDraft(drafts.current.get(engine.chatId) ?? "");
  }
  const typed = useTypedExamples(examples, !!welcome && draft === "");
  const [emailError, setEmailError] = useState(false);
  const [files, setFiles] = useState<PickedFile[]>([]);
  const { step } = engine;
  const canAttach = step === "appealSent"; // more proof for an appeal in review
  useEffect(() => { setFiles([]); setEmailError(false); }, [canAttach, engine.chatId]);
  const isEmail = step === "email" || step === "checking";
  const placeholder = isEmail
    ? "Your email (optional)"
    : step === "handed" || step === "teamReplied" || step === "appealSent" || step === "appealDecided"
      ? "Reply to us…"
      : welcome ? (typed ?? "Ask anything, in your own words…") : "Type your message…";

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!draft.trim() && files.length === 0) return;
    if (files.some((f) => f.error)) return; // the message is already under the file
    if (welcome) sentFirst.current = true;
    const r = engine.send(draft, files);
    if (r === "invalid-email") { setEmailError(true); return; }
    if (r === "ok") { setDraft(""); setFiles([]); setEmailError(false); }
  }
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
  }

  const hero = variant === "hero";
  const field = (
    <textarea
      ref={inputRef}
      id={`${uid}-input`}
      className={hero ? h.input : s.input}
      rows={1}
      value={draft}
      placeholder={placeholder}
      inputMode={isEmail ? "email" : "text"}
      autoComplete={isEmail ? "email" : "off"}
      spellCheck={!isEmail}
      enterKeyHint="send"
      aria-invalid={emailError || undefined}
      aria-describedby={emailError ? `${uid}-err` : undefined}
      onChange={(e) => { sentFirst.current = false; setDraft(e.target.value); if (emailError) setEmailError(false); }}
      onKeyDown={onKeyDown}
    />
  );
  const sendButton = (
    <button type="submit" className={hero ? h.send : s.send} aria-label="Send" title="Send"
      disabled={step === "checking" || step === "thinking"}>
      <ArrowUpIcon size={hero ? 20 : 18} />
    </button>
  );
  const error = emailError && (
    <p id={`${uid}-err`} className={hero ? h.error : s.error} role="alert">
      <AlertIcon size={14} />Enter an email like name@company.com, or choose Skip.
    </p>
  );
  const label = <label htmlFor={`${uid}-input`} className="sr-only">{isEmail ? "Your email (optional)" : "Your message"}</label>;

  if (hero) {
    return (
      <form className={h.form} onSubmit={submit} noValidate>
        {label}
        {files.length > 0 && <div className={a.attachBar}><FileList files={files} onRemove={(id) => setFiles((l) => l.filter((f) => f.id !== id))} /></div>}
        <div className={[h.box, emailError && h.boxError].filter(Boolean).join(" ")}>
          {/* Grows with the text: a hidden copy (::after, from data-value) sizes the grid cell. */}
          <div className={h.grow} data-value={`${draft} `}>{field}</div>
          {(status || canAttach) && (
            <span className={h.status}>{canAttach && <FilePicker onPick={(f) => setFiles((l) => [...l, ...f])} />}{status}</span>
          )}
          {sendButton}
        </div>
        {error}
      </form>
    );
  }
  return (
    <form className={s.composer} onSubmit={submit} noValidate>
      {error}
      <div className={[s.field, emailError && s.fieldError].filter(Boolean).join(" ")}>
        {label}
        {field}
        {sendButton}
      </div>
      <p className={s.footnote}>Your chat history is saved on this device only.</p>
    </form>
  );
}
