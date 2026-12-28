import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import { Modal } from "./Modal";
import { WorkButton } from "./WorkButton";
import s from "./LibraryForm.module.css";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Invite a teammate by email (A6). They show as "Invited" until they join. */
export function InviteModal({ open, takenEmails, onClose, onInvite }: {
  open: boolean;
  /** Emails already on the team, so the same person isn't invited twice. */
  takenEmails: string[];
  onClose: () => void;
  onInvite: (values: { email: string; role: "admin" | "agent" }) => Promise<void>;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "agent">("agent");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    setEmail("");
    setRole("agent");
    setError(null);
  }, [open]);

  async function invite() {
    const value = email.trim().toLowerCase();
    if (!EMAIL.test(value)) { setError("Enter an email like name@company.com."); return; }
    if (takenEmails.includes(value)) { setError("This person is already on your team."); return; }
    setBusy(true);
    setError(null);
    try {
      await onInvite({ email: value, role });
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Invite teammate"
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <WorkButton loading={busy} loadingLabel="Sending…" onClick={invite}>Send invite</WorkButton>
        </>
      }
    >
      <div className={s.form}>
        <p className={s.intro}>They get an email to join your team. Until then they show as Invited and can't own requests.</p>
        <div className={s.field}>
          <label htmlFor={`${id}-email`} className="admin-label">Work email</label>
          <input id={`${id}-email`} type="email" className={s.line} value={email} placeholder="name@company.com"
            aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
            onChange={(e) => { setEmail(e.target.value); setError(null); }}
            onKeyDown={(e) => { if (e.key === "Enter") invite(); }} />
        </div>
        <fieldset className={s.choices}>
          <legend className="admin-label">Role</legend>
          <label className={s.choice}>
            <input type="radio" name={`${id}-role`} checked={role === "agent"} onChange={() => setRole("agent")} />
            <span><strong>Agent</strong> <span className={s.hint}>Answers requests.</span></span>
          </label>
          <label className={s.choice}>
            <input type="radio" name={`${id}-role`} checked={role === "admin"} onChange={() => setRole("admin")} />
            <span><strong>Admin</strong> <span className={s.hint}>Answers requests and changes Settings.</span></span>
          </label>
        </fieldset>
        {error && <p id={`${id}-error`} className={s.error} role="alert">⚠ {error}</p>}
      </div>
    </Modal>
  );
}
