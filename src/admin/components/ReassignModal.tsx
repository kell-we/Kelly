import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import type { Agent, ID } from "@shared/types";
import { Modal } from "./Modal";
import { WorkButton } from "./WorkButton";
import { isAway } from "../lib/presence";
import { openCount } from "../lib/owners";
import s from "./LibraryForm.module.css";

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/**
 * Reassign (team leader only; request page, lists, bulk bar): pick a teammate and say why (required).
 * `initialId`: already picked in a small owner picker, so only the reason is left. `count`: how many requests (bulk).
 * Each person shows how many open requests they have, so the leader can see who's least busy.
 * Away people can't be picked (no new requests go to them).
 */
export function ReassignModal({ open, people, currentId, meId, initialId = "", count = 1, onClose, onSave }: {
  open: boolean;
  /** Joined teammates on this side. */
  people: Agent[];
  /** null: several requests with different owners. */
  currentId: ID | null;
  meId: ID;
  initialId?: ID;
  count?: number;
  onClose: () => void;
  onSave: (agentId: ID, reason: string) => Promise<void>;
}) {
  const [agentId, setAgentId] = useState<ID>("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: "person" | "reason" | null; text: string } | null>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    setAgentId(initialId);
    setReason("");
    setError(null);
  }, [open, initialId]);

  async function save() {
    if (!agentId) { setError({ field: "person", text: "Pick who should own it." }); return; }
    if (!reason.trim()) { setError({ field: "reason", text: "Write a short reason. Your team sees it on this request." }); return; }
    setBusy(true);
    setError(null);
    try {
      await onSave(agentId, reason.trim());
    } catch (e) {
      setError({ field: null, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title={count > 1 ? `Assign ${count} requests` : initialId === meId ? "Assign to me" : "Reassign request"}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <WorkButton loading={busy} onClick={save}>{count > 1 || initialId === meId ? "Assign" : "Reassign"}</WorkButton>
        </>
      }
    >
      <div className={s.form}>
        <fieldset className={s.choices} aria-invalid={error?.field === "person" ? true : undefined}>
          <legend className="admin-label">New owner</legend>
          {people.map((a) => {
            const away = isAway(a.id) && a.id !== meId;
            const current = a.id === currentId;
            const n = openCount(a.id);
            return (
              <label key={a.id} className={s.choice}>
                <input type="radio" name={`${id}-p`} value={a.id} checked={agentId === a.id} disabled={away || current}
                  onChange={() => { setAgentId(a.id); setError(null); }} />
                <span>
                  {a.id === meId ? `${a.firstName} (you)` : a.firstName} · {n} open
                  {current && <span className={s.hint}> (owns it now)</span>}
                  {away && <span className={s.hint}> (Away)</span>}
                </span>
              </label>
            );
          })}
        </fieldset>

        <div className={s.field}>
          <label htmlFor={`${id}-r`} className="admin-label">Reason (required)</label>
          <textarea id={`${id}-r`} className={s.text} rows={3} value={reason} maxLength={140} data-autofocus={initialId ? "" : undefined}
            placeholder="e.g. Mai knows the balance screens best."
            aria-invalid={error?.field === "reason" ? true : undefined}
            onChange={(e) => { setReason(e.target.value); setError(null); }} />
        </div>

        {error && <p className={s.error} role="alert">⚠ {error.text}</p>}
      </div>
    </Modal>
  );
}
