import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import { Modal } from "./Modal";
import { WorkButton } from "./WorkButton";
import { hoursFor, hoursLabel, urgencyLabel, urgencyOrder, type RuleScope, type Urgency } from "../lib/urgencyRules";
import s from "./LibraryForm.module.css";

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/**
 * Change urgency (request page and lists): pick a new urgency and say why (required).
 * `initial`: already picked in the small urgency picker, so only the reason is left.
 * The reply time follows the new urgency (the request's side's Settings → Reply time per urgency, working hours).
 */
export function ChangeUrgencyModal({ open, current, initial, scope, onClose, onSave }: {
  open: boolean;
  current: Urgency;
  initial?: Urgency;
  /** Whose reply times: the request's own side. */
  scope: RuleScope;
  onClose: () => void;
  onSave: (urgency: Urgency, reason: string) => Promise<void>;
}) {
  const [urgency, setUrgency] = useState<Urgency>(current);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: "urgency" | "reason" | null; text: string } | null>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    setUrgency(initial ?? current);
    setReason("");
    setError(null);
  }, [open, current, initial]);

  async function save() {
    if (urgency === current) { setError({ field: "urgency", text: "Pick a different urgency." }); return; }
    if (!reason.trim()) { setError({ field: "reason", text: "Write why the urgency changes. Your team sees it on this request." }); return; }
    setBusy(true);
    setError(null);
    try {
      await onSave(urgency, reason.trim());
    } catch (e) {
      setError({ field: null, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Change urgency"
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <WorkButton loading={busy} onClick={save}>Change urgency</WorkButton>
        </>
      }
    >
      <div className={s.form}>
        <fieldset className={s.choices} aria-invalid={error?.field === "urgency" ? true : undefined}>
          <legend className="admin-label">New urgency</legend>
          {urgencyOrder.map((u) => (
            <label key={u} className={s.choice}>
              <input type="radio" name={`${id}-u`} value={u} checked={urgency === u}
                onChange={() => { setUrgency(u); setError(null); }} />
              <span>
                {urgencyLabel[u]} · reply within {hoursLabel(hoursFor(scope, u))}
                {u === current && <span className={s.hint}> (now)</span>}
              </span>
            </label>
          ))}
        </fieldset>

        <div className={s.field}>
          <label htmlFor={`${id}-r`} className="admin-label">Reason (required)</label>
          <textarea id={`${id}-r`} className={s.text} rows={3} value={reason} data-autofocus={initial ? "" : undefined} placeholder="e.g. The customer's ads are off and they spend daily"
            aria-invalid={error?.field === "reason" ? true : undefined}
            onChange={(e) => { setReason(e.target.value); setError(null); }} />
        </div>

        {error && <p className={s.error} role="alert">⚠ {error.text}</p>}
      </div>
    </Modal>
  );
}
