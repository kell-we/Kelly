import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import { Modal } from "./Modal";
import s from "./LibraryForm.module.css";

const MIN = 8;

/**
 * Change password (user menu, partner side only: Ecomdy staff use their Lark account).
 * Prototype: checks the three fields, then shows "Password changed". Nothing is saved.
 */
export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<{ field: "current" | "next" | "confirm"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const id = useId();

  // Empty form each time it opens.
  useEffect(() => {
    if (!open) return;
    setCurrent(""); setNext(""); setConfirm(""); setError(null); setDone(false);
  }, [open]);

  async function save() {
    if (!current) { setError({ field: "current", text: "Type your current password." }); return; }
    if (next.length < MIN) { setError({ field: "next", text: `Use at least ${MIN} characters for the new password.` }); return; }
    if (next === current) { setError({ field: "next", text: "The new password must be different from the current one." }); return; }
    if (confirm !== next) { setError({ field: "confirm", text: "The two new passwords don't match." }); return; }
    setBusy(true);
    await new Promise((r) => setTimeout(r, 400)); // feels like a save; nothing is stored
    setBusy(false);
    setDone(true);
  }

  const field = (key: "current" | "next" | "confirm", label: string, value: string, set: (v: string) => void, autoComplete: string, hint?: string) => (
    <div className={s.field}>
      <label htmlFor={`${id}-${key}`} className="admin-label">{label}</label>
      <input
        id={`${id}-${key}`}
        type="password"
        className={s.line}
        value={value}
        autoComplete={autoComplete}
        aria-invalid={error?.field === key ? true : undefined}
        aria-describedby={[hint && `${id}-${key}-hint`, error?.field === key && `${id}-error`].filter(Boolean).join(" ") || undefined}
        onChange={(e) => { set(e.target.value); setError(null); }}
        onKeyDown={(e) => { if (e.key === "Enter") save(); }}
      />
      {hint && <p id={`${id}-${key}-hint`} className={s.hint}>{hint}</p>}
    </div>
  );

  return (
    <Modal
      open={open}
      title={done ? "Password changed" : "Change password"}
      onClose={onClose}
      actions={done
        ? <Button onClick={onClose}>Done</Button>
        : (
          <>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button loading={busy} loadingLabel="Saving…" onClick={save}>Change password</Button>
          </>
        )}
    >
      {done ? (
        <p role="status">Password changed. Use the new one next time you sign in.</p>
      ) : (
        <div className={s.form}>
          {field("current", "Current password", current, setCurrent, "current-password")}
          {field("next", "New password", next, setNext, "new-password", `At least ${MIN} characters.`)}
          {field("confirm", "Confirm new password", confirm, setConfirm, "new-password")}
          {error && <p id={`${id}-error`} className={s.error} role="alert">⚠ {error.text}</p>}
        </div>
      )}
    </Modal>
  );
}
