import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@shared/components";
import s from "./AskBox.module.css";

interface AskBoxProps {
  /** Read by screen readers (the box has no visible label). */
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  /** Ask button or Enter, with text in the box. */
  onAsk: (question: string) => void;
}

/**
 * "Ask first, search second" box (D1, D2, D4). Typing searches; Ask / Enter opens the chat
 * with the question already sent. Ask is always enabled and checks for text on click.
 */
export function AskBox({ label, placeholder, value, onChange, onAsk }: AskBoxProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);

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
    <form role="search" className={s.form} onSubmit={submit} noValidate>
      <label htmlFor={id} className="sr-only">{label}</label>
      <div className={[s.box, error && s.invalid].filter(Boolean).join(" ")}>
        <span className={s.icon} aria-hidden="true">🔍</span>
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
        <Button type="submit">Ask</Button>
      </div>
      {error && <p id={`${id}-err`} className={s.error} role="alert">⚠ Type your question first</p>}
    </form>
  );
}
