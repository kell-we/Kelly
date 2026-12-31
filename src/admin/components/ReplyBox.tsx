import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { SavedReply } from "@shared/types";
import { scrollIntoViewGently } from "../lib/motion";
import { useWork } from "../lib/work";
import { WorkButton } from "./WorkButton";
import { EdevIcon } from "../edev/EdevIcon";
import s from "./ReplyBox.module.css";

type Mode = "reply" | "note";

interface ReplyBoxProps {
  /** false = only internal notes (view-only request, or solved). */
  canReply: boolean;
  /** Why replying is off, shown above the box. */
  noReplyReason?: string;
  savedReplies: SavedReply[];
  /** `saved` (lib/work): resolves when the button has finished ("Sent" / "Solved"). */
  onReply: (text: string, saved: () => Promise<void>) => Promise<void>;
  onAskForInfo: (text: string) => Promise<void>;
  onNote: (text: string) => Promise<void>;
  /** "secondary" when another button is this screen's primary (e.g. Unblock on an appeal). Default "primary". */
  sendVariant?: "primary" | "secondary";
  /** Reply-mode send button. Default "Send reply". */
  sendLabel?: string;
  /**
   * Reply mode: where it goes, shown above the box. Default "Sends to the customer's chat". Pages pass
   * "…chat + email" only when the customer gave an email (lib/requests sendsTo).
   */
  replyHint?: string;
  /**
   * Show "Ask for more info" in Reply mode. Default true. Appeals turn it off: there it sits in the decision bar,
   * next to Unblock and Keep block.
   */
  showAsk?: boolean;
  /** Every request that can be solved: a second button, "Send & solve". */
  onReplyAndSolve?: (text: string, saved: () => Promise<void>) => Promise<void>;
  /** Text to put back in the box (an undone reply). A new `n` = put it back again. */
  draft?: { text: string; n: number } | null;
  /** "Use in reply" (Ask eDev): added below any text already there, and never sent by itself. A new `n` = add again. */
  add?: { text: string; n: number } | null;
  /** The box got taller or smaller to fit an added text. */
  onGrow?: () => void;
  /** "Write with eDev", inside the empty box in Reply mode. Ecomdy staff only: partners' pages don't pass it. */
  onWriteWithEdev?: () => void;
  /** Small grey line left of the buttons, e.g. "The customer sees your reply, not your name.". */
  footerNote?: string;
}

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/**
 * Reply box on Request detail, right under the chat card (normal flow; the chat scrolls inside its card).
 * Reply mode sends to the customer's chat (+ email when they gave one); Internal note mode is only for staff.
 * The two must never be mixed up: the line above the box says where it goes ("🔒 Internal note · only staff see
 * this" in note mode), and a note's box has a 3px yellow left edge. The box stays white in both modes.
 * Typing "/" at the start shows saved replies: ↑ ↓ to move, Enter to insert, Esc to close.
 * Always the same height in both modes (the line above the box is one line in both; an error takes the empty
 * footer space next to the buttons), so the Reply / Internal note tabs never move.
 */
export function ReplyBox({
  canReply, noReplyReason, savedReplies, onReply, onAskForInfo, onNote, sendVariant = "primary", sendLabel = "Send reply",
  replyHint = "Sends to the customer's chat", showAsk = true, onReplyAndSolve, draft, add, onGrow, onWriteWithEdev, footerNote,
}: ReplyBoxProps) {
  const id = useId();
  const [chosenMode, setMode] = useState<Mode>("reply");
  const mode: Mode = canReply ? chosenMode : "note";
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"send" | "ask" | "solve" | null>(null);
  const work = useWork();
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [menuClosed, setMenuClosed] = useState(false);
  const boxRef = useRef<HTMLTextAreaElement>(null);

  // Saved replies: only in Reply mode, while the text is "/" + an optional search word.
  const slash = mode === "reply" && /^\/[^\n]*$/.test(text) ? text.slice(1).trim().toLowerCase() : null;
  const matches = slash === null ? [] : savedReplies.filter((r) => `${r.title} ${r.body}`.toLowerCase().includes(slash));
  const menuOpen = slash !== null && !menuClosed;
  const menuId = `${id}-saved`;
  const optionId = (i: number) => `${id}-saved-${i}`;

  const restored = useRef(0);
  useEffect(() => {
    if (!draft || restored.current === draft.n) return;
    restored.current = draft.n;
    setMode("reply");
    setText((now) => (now.trim() ? `${draft.text}\n\n${now}` : draft.text)); // never drops something typed since
  }, [draft]);

  // Text from Ask eDev. A half-written internal note never ends up in the reply: it waits under Internal note.
  const [aside, setAside] = useState<{ mode: Mode; text: string } | null>(null);
  const [glow, setGlow] = useState(false);
  const grown = useRef(false);
  const added = useRef(add?.n ?? 0);
  const newText = useRef(false);
  useEffect(() => {
    if (!add || added.current === add.n || !canReply) return;
    added.current = add.n;
    const note = mode === "note";
    const now = note ? (aside?.mode === "reply" ? aside.text : "") : slash !== null ? "" : text; // a half-typed "/…" goes
    if (note) setAside(text.trim() ? { mode: "note", text } : null);
    newText.current = true;
    setMode("reply");
    setError(null);
    setText(now.trim() ? `${now.trimEnd()}\n\n${add.text}` : add.text);
    setGlow(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [add]);
  useEffect(() => {
    if (!glow) return;
    const t = window.setTimeout(() => setGlow(false), 1000);
    return () => window.clearTimeout(t);
  }, [glow, add]);
  // The box grows to show an added text, and goes back to 2 lines once it's empty again.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    if (newText.current) {
      newText.current = false;
      grown.current = true;
      box.style.height = "";
      box.style.height = `${box.scrollHeight + 2}px`;
      box.focus({ preventScroll: true });
      box.setSelectionRange(box.value.length, box.value.length);
      box.scrollTop = box.scrollHeight;
      onGrow?.();
      requestAnimationFrame(() => scrollIntoViewGently(box.closest("section")));
    } else if (grown.current && !text) {
      grown.current = false;
      box.style.height = "";
      onGrow?.();
    }
  }, [text, onGrow]);

  /** Reply / Internal note. A text set aside for that side comes back; the other one waits. */
  function switchTo(next: Mode) {
    if (aside && aside.mode === next && next !== mode) {
      setAside(text.trim() ? { mode, text } : null);
      setText(aside.text);
    }
    setMode(next);
    setError(null);
  }

  function change(value: string) {
    setText(value);
    setError(null);
    setActive(0);
    if (!value.startsWith("/")) setMenuClosed(false);
  }

  function insert(reply: SavedReply) {
    setText(reply.body);
    setMenuClosed(false);
    requestAnimationFrame(() => {
      const box = boxRef.current;
      if (!box) return;
      box.focus();
      box.setSelectionRange(box.value.length, box.value.length);
    });
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!menuOpen || matches.length === 0) {
      if (menuOpen && e.key === "Escape") { e.preventDefault(); setMenuClosed(true); }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % matches.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + matches.length) % matches.length); }
    else if (e.key === "Enter") { e.preventDefault(); insert(matches[Math.min(active, matches.length - 1)]); }
    else if (e.key === "Escape") { e.preventDefault(); setMenuClosed(true); }
  }

  async function run(kind: "send" | "ask" | "solve") {
    if (busy) return;
    const value = text.trim();
    if (!value || (mode === "reply" && value.startsWith("/") && slash !== null)) {
      setError(kind === "ask" ? "Write your question in the box first." : mode === "reply" ? "Write a reply first." : "Write a note first.");
      boxRef.current?.focus();
      return;
    }
    setError(null);
    // A reply is in the chat at once, so it leaves the box at once. It comes back if sending fails.
    const reply = kind === "solve" || (kind === "send" && mode === "reply");
    if (reply) setText("");
    try {
      setBusy(kind);
      if (kind === "solve") await work.run((saved) => onReplyAndSolve!(value, saved));
      else if (kind === "ask") await onAskForInfo(value);
      else if (mode === "reply") await work.run((saved) => onReply(value, saved));
      else await onNote(value);
      if (!reply) setText("");
    } catch (e) {
      if (reply) setText((now) => (now.trim() ? `${value}\n\n${now}` : value)); // never drops something typed since
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <section className={`${s.box} ${glow ? s.glow : ""}`} aria-label="Reply">
      {/* One row: Reply / Internal note, then where it goes. One line in both modes, so nothing moves when switching. */}
      <div className={s.topRow}>
      {canReply ? (
        <div className={s.toggle} role="group" aria-label="Write a">
          <button type="button" className={s.toggleButton} aria-pressed={mode === "reply"} onClick={() => switchTo("reply")}>
            Reply
          </button>
          <button type="button" className={`${s.toggleButton} ${s.noteToggle}`} aria-pressed={mode === "note"} onClick={() => switchTo("note")}>
            Internal note
          </button>
        </div>
      ) : (
        noReplyReason && <p className={s.reason}>{noReplyReason}</p>
      )}
      <p id={hintId} className={mode === "note" ? s.noteLabel : s.hint}>
        {mode === "note" ? <><span aria-hidden="true">🔒 </span>Internal note · only staff see this</> : replyHint}
      </p>
      </div>

      <div className={s.field}>
        <label htmlFor={`${id}-text`} className="sr-only">{mode === "reply" ? "Reply to the customer" : "Internal note"}</label>
        <textarea
          ref={boxRef}
          id={`${id}-text`}
          className={`${s.textarea} ${mode === "note" ? s.noteText : ""}`}
          rows={2}
          value={text}
          placeholder={mode === "reply" ? "Write a reply… Type / for saved replies" : "Write an internal note…"}
          onChange={(e) => change(e.target.value)}
          onKeyDown={onKeyDown}
          aria-describedby={`${hintId}${error ? ` ${errorId}` : ""}`}
          aria-invalid={error ? true : undefined}
          aria-controls={menuOpen ? menuId : undefined}
          aria-activedescendant={menuOpen && matches.length > 0 ? optionId(Math.min(active, matches.length - 1)) : undefined}
        />
        {onWriteWithEdev && canReply && mode === "reply" && !text && busy === null && (
          <button type="button" className={s.write} onClick={onWriteWithEdev}><EdevIcon size={14} /> Write with eDev</button>
        )}

        {menuOpen && (
          <div className={s.menu}>
            <p className={s.menuTitle} aria-hidden="true">Saved replies</p>
            {matches.length > 0 ? (
              <ul id={menuId} role="listbox" aria-label="Saved replies" className={s.menuList}>
                {matches.map((r, i) => (
                  <li
                    key={r.id}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    className={[s.option, i === active && s.active].filter(Boolean).join(" ")}
                    onMouseMove={() => setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insert(r)}
                  >
                    <span className={s.optionTitle}>{r.title}</span>
                    <span className={s.optionBody} title={r.body}>{r.body}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.menuEmpty}>No saved replies match “{slash}”.</p>
            )}
            <p className="sr-only" role="status">
              {matches.length > 0 ? `${matches.length} saved replies. Up and down arrows to move, Enter to insert.` : "No saved replies match."}
            </p>
          </div>
        )}
      </div>

      <div className={s.footer}>
        {/* Left of the buttons: an error, else the small note (e.g. "Customer sees: …"). Same line: the box never grows. */}
        {error ? <p id={errorId} className={s.error} role="alert">⚠ {error}</p> : <p className={s.footerNote}>{footerNote}</p>}
        <div className={s.buttons}>
          {mode === "reply" && showAsk && (
            <WorkButton variant="secondary" loading={busy === "ask"} loadingLabel="Sending…" disabled={busy !== null && busy !== "ask"} onClick={() => run("ask")}>
              Ask for more info
            </WorkButton>
          )}
          {mode === "reply" && onReplyAndSolve && (
            <WorkButton variant="secondary" phase={busy === "solve" ? work.phase : null} loadingLabel="Sending…" doneLabel="Solved" disabled={busy !== null && busy !== "solve"} onClick={() => run("solve")}>
              Send &amp; solve
            </WorkButton>
          )}
          <WorkButton variant={sendVariant} loading={busy === "send"} phase={mode === "reply" ? (busy === "send" ? work.phase : null) : undefined} doneLabel="Sent" loadingLabel={mode === "reply" ? "Sending…" : "Adding…"} disabled={busy !== null && busy !== "send"} onClick={() => run("send")}>
            {mode === "reply" ? sendLabel : "Add note"}
          </WorkButton>
        </div>
      </div>
    </section>
  );
}
