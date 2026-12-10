import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import { ArrowUpIcon, SearchIcon } from "./Icons";
import s from "./AskBox.module.css";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

interface AskBoxProps {
  /** Read by screen readers (the box has no visible label). */
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** Ask button or Enter, with text in the box. */
  onAsk: (question: string) => void;
  /** ⌘K (Mac) / Ctrl K anywhere on the page puts the cursor in the box. Use on one box per page. */
  shortcut?: boolean;
  /** "compact": slimmer box for page headers (D2 service / all articles). Default = the big hero box. */
  size?: "default" | "compact";
  /** Small extra shown inside the box, just left of the Ask button (e.g. the hero's "Assistant online" status). */
  beforeAsk?: ReactNode;
  /** Multi-line question box (grows as you type). Enter asks; Shift+Enter adds a new line. */
  multiline?: boolean;
}

/**
 * "Ask first, search second" box (D1, D2, D4). Typing searches; Ask / Enter opens the chat
 * with the question already sent. Ask is always enabled; with no text it does nothing.
 */
export function AskBox({ label, placeholder, value, onChange, onAsk, shortcut, size = "default", beforeAsk, multiline }: AskBoxProps) {
  const compact = size === "compact";
  const id = useId();
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if ((isMac ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const q = value.trim();
    // Empty question: do nothing (no message), just keep the cursor in the box.
    if (!q) {
      input.current?.focus();
      return;
    }
    onAsk(q);
  }

  return (
    <form role="search" className={[s.form, compact && s.compact].filter(Boolean).join(" ")} onSubmit={submit} noValidate>
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className={s.box}>
        <SearchIcon className={s.icon} size={compact ? 18 : 22} />
        {multiline ? (
          // Auto-resize with the CSS "grid hack": a hidden copy of the text (::after, from data-value) sits in the
          // same grid cell as the textarea and sets the height. One row when empty; no JavaScript measuring.
          <div className={s.grow} data-grow="" data-value={`${value} `}>
          <textarea
            ref={input}
            id={id}
            className={[s.input, s.multiline].join(" ")}
            rows={1}
            enterKeyHint="send"
            autoComplete="off"
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          </div>
        ) : (
          <input
            ref={input}
            id={id}
            className={s.input}
            type="search"
            enterKeyHint="send"
            autoComplete="off"
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
        {beforeAsk}
        <button type="submit" className={s.ask} aria-label="Ask the assistant" title="Ask the assistant">
          <ArrowUpIcon size={compact ? 16 : 20} />
        </button>
      </div>
    </form>
  );
}
