import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import { Modal } from "./Modal";
import { WorkButton } from "./WorkButton";
import s from "./LibraryForm.module.css";

/**
 * A7b · Send back to partner (Ecomdy). The reason is required: the partner team sees it in a
 * "Sent back to your team" banner. Ecomdy can't see the request any more afterwards (privacy rule).
 */
export function SendBackModal({ open, partnerName, onClose, onSendBack }: {
  open: boolean;
  partnerName: string;
  onClose: () => void;
  onSendBack: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  // A fresh box each time it opens.
  useEffect(() => {
    if (!open) return;
    setReason("");
    setError(null);
  }, [open]);

  async function send() {
    if (!reason.trim()) { setError("Add a reason so the partner team knows what to do next."); return; }
    setBusy(true);
    setError(null);
    try {
      await onSendBack(reason.trim());
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title={`Send back to ${partnerName}?`}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <WorkButton loading={busy} loadingLabel="Sending…" onClick={send}>Send back</WorkButton>
        </>
      }
    >
      <div className={s.form}>
        <p className={s.intro}>
          The partner's team takes it over again and replies to the customer. You won't see this request after that.
        </p>
        <div className={s.field}>
          <label htmlFor={id} className="admin-label">Reason (required)</label>
          <textarea
            id={id}
            className={s.text}
            rows={4}
            value={reason}
            placeholder="e.g. TikTok lifted the suspension. Please confirm with the customer that ads are running."
            onChange={(e) => { setReason(e.target.value); setError(null); }}
            aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
            aria-invalid={error ? true : undefined}
          />
          <p id={`${id}-hint`} className={s.hint}>The partner team will see this</p>
        </div>
        {error && <p id={`${id}-error`} className={s.error} role="alert">⚠ {error}</p>}
      </div>
    </Modal>
  );
}
