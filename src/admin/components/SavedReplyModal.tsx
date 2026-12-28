import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import type { IssueType, SavedReply } from "@shared/types";
import { Dropdown } from "./Dropdown";
import { Modal } from "./Modal";
import { issueLabel } from "../lib/library";
import { WorkButton } from "./WorkButton";
import s from "./LibraryForm.module.css";

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/** Add or edit a saved reply: the "/" replies staff insert in the reply box. Customers never see the list. */
export function SavedReplyModal({ open, reply, onClose, onSave }: {
  open: boolean;
  reply?: SavedReply | null;
  onClose: () => void;
  onSave: (values: Pick<SavedReply, "title" | "body" | "issueType">) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: "title" | "body" | null; text: string } | null>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    setTitle(reply?.title ?? "");
    setBody(reply?.body ?? "");
    setIssue(reply?.issueType ?? "");
    setError(null);
  }, [open, reply]);

  async function save() {
    if (!title.trim()) { setError({ field: "title", text: "Give the saved reply a short title." }); return; }
    if (!body.trim()) { setError({ field: "body", text: "Write the reply text." }); return; }
    setBusy(true);
    setError(null);
    try {
      await onSave({ title: title.trim(), body: body.trim(), issueType: (issue || null) as IssueType | null });
    } catch (e) {
      setError({ field: null, text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title={reply ? "Edit saved reply" : "New saved reply"}
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <WorkButton loading={busy} loadingLabel="Saving…" onClick={save}>{reply ? "Save changes" : "Add saved reply"}</WorkButton>
        </>
      }
    >
      <div className={s.form}>
        <p className={s.intro}>Only your team sees saved replies. Type / in a reply to insert one, then edit it before sending.</p>

        <div className={s.field}>
          <label htmlFor={`${id}-t`} className="admin-label">Title</label>
          <input id={`${id}-t`} className={s.line} value={title} placeholder="e.g. Ask for bank statement"
            aria-invalid={error?.field === "title" ? true : undefined}
            onChange={(e) => { setTitle(e.target.value); setError(null); }} />
        </div>

        <div className={s.field}>
          <label htmlFor={`${id}-b`} className="admin-label">Reply text</label>
          <textarea id={`${id}-b`} className={s.text} rows={5} value={body}
            aria-invalid={error?.field === "body" ? true : undefined}
            onChange={(e) => { setBody(e.target.value); setError(null); }} />
        </div>

        <div className={s.field}>
          <Dropdown label="Topic" value={issue} onChange={setIssue}
            options={[{ value: "", label: "Any topic" }, ...(Object.keys(issueLabel) as IssueType[]).map((k) => ({ value: k, label: issueLabel[k] }))]} />
        </div>

        {error && <p className={s.error} role="alert">⚠ {error.text}</p>}
      </div>
    </Modal>
  );
}
