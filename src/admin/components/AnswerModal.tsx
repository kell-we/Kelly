import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import type { BotAnswer, ID, IssueType, Product } from "@shared/types";
import { Dropdown } from "./Dropdown";
import { Modal } from "./Modal";
import type { AnswerInput } from "../lib/library";
import { useWork } from "../lib/work";
import { WorkButton } from "./WorkButton";
import s from "./LibraryForm.module.css";

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/**
 * Add or edit one chatbot answer (A5). With `answer` it edits (and can turn the answer off);
 * without, it adds a new one, pre-filled from `start` (e.g. a question from Most asked).
 * kind "technical" (A7c, Ecomdy): the same form for a technical answer every partner sees read-only
 * ("From the dev team"). It's saved for all products, so there's no Product field.
 * kind "common" (A7c Common issues, Ecomdy): "Add to Chatbot knowledge", an answer for Ecomdy's OWN chatbot
 * (partners never see it). Bold sentence-case labels like the Chatbot settings tab. All products, so no Product field.
 */
export function AnswerModal({ open, answer, start, products, kind = "chatbot", onClose, onSave }: {
  open: boolean;
  kind?: "chatbot" | "technical" | "common";
  answer?: BotAnswer | null;
  start?: { question?: string; productId?: ID | null; issueType?: IssueType | null };
  /** Products the team runs (the dropdown's options). */
  products: Product[];
  onClose: () => void;
  /** `saved` (lib/work, kind "common"): await it after saving, before closing, so the button can say "Added" first. */
  onSave: (values: AnswerInput, saved: () => Promise<void>) => Promise<void>;
}) {
  const [question, setQuestion] = useState("");
  const [also, setAlso] = useState("");
  const [text, setText] = useState("");
  const [productId, setProductId] = useState("");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const work = useWork();
  const [error, setError] = useState<{ field: "question" | "answer" | null; text: string } | null>(null);
  const id = useId();

  // Fill the form again each time it opens.
  useEffect(() => {
    if (!open) return;
    setQuestion(answer?.question ?? start?.question ?? "");
    setAlso(answer?.alsoMatches.join(", ") ?? "");
    setText(answer?.answer ?? "");
    setProductId(answer?.productId ?? start?.productId ?? "");
    setActive(answer?.active ?? true);
    setError(null);
  }, [open, answer, start]);

  async function save() {
    if (!question.trim()) { setError({ field: "question", text: "Add the question customers ask." }); return; }
    if (!text.trim()) { setError({ field: "answer", text: "Write the answer the chatbot should give." }); return; }
    setBusy(true);
    setError(null);
    try {
      await work.run((saved) => onSave({
        question: question.trim(),
        alsoMatches: also.split(",").map((x) => x.trim()).filter(Boolean),
        answer: text.trim(),
        productId: productId || null,
        issueType: answer?.issueType ?? start?.issueType ?? null,
        active,
      }, saved));
    } catch (e) {
      setError({ field: null, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  const editing = Boolean(answer);
  const technical = kind === "technical";
  const common = kind === "common";
  // Common issues: bold sentence-case labels (no grey uppercase).
  const labelCls = common ? s.boldLabel : "admin-label";
  return (
    <Modal
      open={open}
      title={common ? "Add to Chatbot knowledge" : technical ? (editing ? "Edit technical answer" : "New technical answer") : editing ? "Edit chatbot answer" : "New chatbot answer"}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <WorkButton loading={busy} phase={common ? work.phase : undefined} loadingLabel={common ? "Adding…" : "Saving…"} doneLabel="Added" onClick={save}>{editing ? "Save changes" : technical && !common ? "Add technical answer" : "Add answer"}</WorkButton>
        </>
      }
    >
      <div className={s.form}>
        {!editing && kind === "chatbot" && <p className={s.intro}>When a customer asks this, the chatbot gives your answer straight away.</p>}
        {common && <p className={s.intro}>This answer goes into Ecomdy's Chatbot knowledge. You can edit it there later.</p>}
        {technical && <p className={s.intro}>Partners see this as a read-only product fact. They still write their own chatbot answers.</p>}
        {answer?.fromConversationId && <span className={s.source}>From request #{answer.fromConversationId}</span>}

        <div className={s.field}>
          <label htmlFor={`${id}-q`} className={labelCls}>Customer asks</label>
          <textarea id={`${id}-q`} className={s.text} rows={2} value={question}
            aria-invalid={error?.field === "question" ? true : undefined}
            onChange={(e) => { setQuestion(e.target.value); setError(null); }} />
        </div>

        <div className={s.field}>
          <label htmlFor={`${id}-also`} className={labelCls}>Other ways they ask it (optional)</label>
          <input id={`${id}-also`} className={s.line} value={also} placeholder="e.g. money not in balance, transfer missing"
            aria-describedby={`${id}-also-hint`} onChange={(e) => setAlso(e.target.value)} />
          <p id={`${id}-also-hint`} className={s.hint}>Separate them with commas.</p>
        </div>

        <div className={s.field}>
          <label htmlFor={`${id}-a`} className={labelCls}>{technical ? "Answer" : "Chatbot answers"}</label>
          <textarea id={`${id}-a`} className={s.text} rows={4} value={text}
            aria-describedby={`${id}-a-hint`} aria-invalid={error?.field === "answer" ? true : undefined}
            onChange={(e) => { setText(e.target.value); setError(null); }} />
          <p id={`${id}-a-hint`} className={s.hint}>Write it so it works for any customer: no names or account details.</p>
        </div>

        {kind === "chatbot" && <div className={s.field}>
          <Dropdown label="Product" value={productId} onChange={setProductId}
            options={[{ value: "", label: "All products" }, ...products.map((p) => ({ value: p.id, label: p.name }))]} />
        </div>}

        {editing && (
          <label className={s.toggle}>
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            {technical
              ? "Partners see this answer (untick to turn it off: partners and the chatbot stop using it)"
              : "Chatbot uses this answer (untick to turn it off without deleting it)"}
          </label>
        )}

        {error && <p className={s.error} role="alert">⚠ {error.text}</p>}
      </div>
    </Modal>
  );
}
