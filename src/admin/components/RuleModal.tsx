import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import { Dropdown } from "./Dropdown";
import { Modal } from "./Modal";
import { categoryTabs, type Category } from "../lib/library";
import {
  hoursFor, hoursLabel, scopeOfViewer, urgencyLabel, urgencyOrder, type RuleInput, type Urgency, type UrgencyRule,
} from "../lib/urgencyRules";
import { me } from "../lib/me";
import { WorkButton } from "./WorkButton";
import s from "./LibraryForm.module.css";

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");
const categories = categoryTabs.filter((c) => c.id !== "all") as { id: Category; label: string }[];

/**
 * Add or edit an urgency rule (Chatbot knowledge → Urgency rules). Internal: customers never see rules.
 * No reply-time field: the reply time comes from the urgency (Urgent 1h, Normal 4h, Low 24h), like the board's columns.
 */
export function RuleModal({ open, rule, startCategory, startUrgency = "normal", onClose, onSave }: {
  open: boolean;
  rule: UrgencyRule | null;
  /** New rule: the category tab that's open (All → Other). */
  startCategory: Category;
  /** New rule: the board column it was added from ("Add rule" in an empty column). */
  startUrgency?: Urgency;
  onClose: () => void;
  onSave: (input: RuleInput) => Promise<void>;
}) {
  const [category, setCategory] = useState<Category>(startCategory);
  const [text, setText] = useState("");
  const [urgency, setUrgency] = useState<Urgency>(startUrgency);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    setCategory(rule?.category ?? startCategory);
    setText(rule?.text ?? "");
    setUrgency(rule?.urgency ?? startUrgency);
    setError(null);
  }, [open, rule, startCategory, startUrgency]);

  async function save() {
    if (!text.trim()) { setError("Write the rule, e.g. “Payment charged twice or failed”."); return; }
    setBusy(true);
    setError(null);
    try {
      await onSave({ category, text: text.trim(), urgency });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title={rule ? "Edit urgency rule" : "New urgency rule"}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <WorkButton loading={busy} loadingLabel="Saving…" onClick={save}>{rule ? "Save changes" : "Add rule"}</WorkButton>
        </>
      }
    >
      <div className={s.form}>
        <p className={s.intro}>The chatbot uses this rule to set urgency. Customers never see it.</p>
        <div className={s.field}>
          <label htmlFor={`${id}-t`} className="admin-label">Rule</label>
          <input id={`${id}-t`} className={s.line} value={text} placeholder="e.g. Ads stopped after a payment"
            aria-invalid={error && !text.trim() ? true : undefined}
            onChange={(e) => { setText(e.target.value); setError(null); }} />
        </div>
        <div className={s.field}>
          <Dropdown label="Category" value={category} onChange={(v) => setCategory(v as Category)}
            options={categories.map((c) => ({ value: c.id, label: c.label }))} />
        </div>
        <div className={s.field}>
          <Dropdown label="Urgency" value={urgency} onChange={(v) => setUrgency(v as Urgency)}
            options={urgencyOrder.map((u) => ({ value: u, label: `${urgencyLabel[u]} · reply in ${hoursLabel(hoursFor(scopeOfViewer(me), u))}` }))} />
        </div>
        {error && <p className={s.error} role="alert">⚠ {error}</p>}
      </div>
    </Modal>
  );
}
