import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import { Modal } from "./Modal";
import { WorkButton } from "./WorkButton";
import s from "./LibraryForm.module.css";

const TEXT = {
  escalate: {
    title: "Escalate to Ecomdy?", button: "Escalate to Ecomdy", busy: "Escalating…", label: "Note for Ecomdy (required)",
    intro: "Ecomdy takes it over and replies to the customer. You can still read it and add internal notes.",
    placeholder: "e.g. Double charge on one top-up. We can't see the bank side: please check.",
    missing: "Add a short note, so Ecomdy knows what to check.",
  },
  sendBack: {
    title: "Send back to partner?", button: "Send back to partner", busy: "Sending…", label: "Reason (required)",
    intro: "The partner takes it over again and replies to the customer. You won't see this request after that.",
    placeholder: "e.g. TikTok lifted the suspension. Please confirm with the customer that ads are running.",
    missing: "Add a reason, so the partner knows what to do next.",
  },
};
export type HandOff = keyof typeof TEXT;

/** A request changes teams: a partner escalates it, or Ecomdy sends it back. The other team sees the note. */
export function HandOffModal({ kind, open, onClose, onSend }: {
  kind: HandOff; open: boolean; onClose: () => void; onSend: (note: string) => Promise<void>;
}) {
  const t = TEXT[kind];
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  useEffect(() => { if (open) { setNote(""); setError(null); } }, [open]);

  async function send() {
    if (!note.trim()) { setError(t.missing); return; }
    setBusy(true);
    setError(null);
    try { await onSend(note.trim()); } catch (e) { setError(e instanceof Error && e.message ? e.message : "Something went wrong. Try again."); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} title={t.title} onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <WorkButton loading={busy} loadingLabel={t.busy} onClick={send}>{t.button}</WorkButton>
        </>
      }>
      <div className={s.form}>
        <p className={s.intro}>{t.intro}</p>
        <div className={s.field}>
          <label htmlFor={id} className="admin-label">{t.label}</label>
          <textarea id={id} className={s.text} rows={3} value={note} placeholder={t.placeholder}
            aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
            onChange={(e) => { setNote(e.target.value); setError(null); }} />
        </div>
        {error && <p id={`${id}-error`} className={s.error} role="alert">⚠ {error}</p>}
      </div>
    </Modal>
  );
}
