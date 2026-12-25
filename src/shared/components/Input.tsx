import { forwardRef, useId, type InputHTMLAttributes } from "react";
import s from "./Input.module.css";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Helper text under the field. Hidden while an error shows. */
  hint?: string;
  /** Error message. Say how to fix it, don't apologise. Example: "Enter an email like name@company.com". */
  error?: string;
}

/**
 * WF/Input. States: default, focus (2px dark border), error (red border + red message with an icon).
 * Forward the ref so a form can move focus to the first field with an error.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, id, className, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const msgId = `${inputId}-msg`;
  const message = error ?? hint;

  return (
    <div className={[s.wrap, className].filter(Boolean).join(" ")}>
      <label className={s.label} htmlFor={inputId}>{label}</label>
      <input
        ref={ref}
        id={inputId}
        className={[s.field, error && s.invalid].filter(Boolean).join(" ")}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? msgId : undefined}
        {...rest}
      />
      {message && (
        <p id={msgId} className={error ? s.error : s.hint} role={error ? "alert" : undefined}>
          {error && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" /><path d="M12 7.5v5M12 16h.01" />
            </svg>
          )}
          {error ?? hint}
        </p>
      )}
    </div>
  );
});
