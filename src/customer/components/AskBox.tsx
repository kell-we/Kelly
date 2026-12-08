import { useEffect, useId, useRef, useState, type FormEvent } from "react";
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
}

/**
 * "Ask first, search second" box (D1, D2, D4). Typing searches; Ask / Enter opens the chat
 * with the question already sent. Ask is always enabled and checks for text on click.
 */
export function AskBox({ label, placeholder, value, onChange, onAsk, shortcut, size = "default" }: AskBoxProps) {
  const compact = size === "compact";
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);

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
    if (!q) {
      setError(true);
      input.current?.focus();
      return;
    }
    setError(false);
    onAsk(q);
  }

  return (
    <form role="search" className={[s.form, compact && s.compact].filter(Boolean).join(" ")} onSubmit={submit} noValidate>
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className={[s.box, error && s.invalid].filter(Boolean).join(" ")}>
        <SearchIcon className={s.icon} size={compact ? 18 : 22} />
        <input
          ref={input}
          id={id}
          className={s.input}
          type="search"
          enterKeyHint="send"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          aria-invalid={error || undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => { onChange(e.target.value); if (error) setError(false); }}
        />
        <button type="submit" className={s.ask} aria-label="Ask the assistant" title="Ask the assistant">
          <ArrowUpIcon size={compact ? 16 : 20} />
        </button>
      </div>
      {error && <p id={`${id}-err`} className={s.error} role="alert">⚠ Type your question first</p>}
    </form>
  );
}
