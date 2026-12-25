import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Input } from "@shared/components/Input";
import { AlertIcon, BanIcon, CheckCircleIcon, ClockIcon, FileTextIcon, PaperclipIcon, XIcon } from "../components/Icons";
import { dayLong, dayShort, decideBy, FILE_ACCEPT, isDecided, pickFiles, type AppealDraft, type PickedFile, type SentAppeal } from "./appeal";
import { EMAIL, type ChatEngine } from "./engine";
import p from "./ChatPanel.module.css";
import s from "./AppealParts.module.css";

type Errors = Partial<Record<"accountId" | "reason" | "email" | "form", string>>;

/** The form in the chat (mockups 2 and 3). Errors show under each field; nothing typed is lost. */
export function AppealForm({ engine, itemId, accountId }: { engine: ChatEngine; itemId: number; accountId: string }) {
  const uid = useId();
  const key = `${engine.chatId}:${itemId}`;
  const [draft, setDraft] = useState<AppealDraft>(() => engine.appealDrafts.get(key) ?? { accountId, reason: "", email: "", files: [] });
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const idRef = useRef<HTMLInputElement>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // First empty field, ready to type in.
  useEffect(() => { (draft.accountId ? reasonRef : idRef).current?.focus({ preventScroll: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, when it opens

  const change = (part: Partial<AppealDraft>, clear?: keyof Errors) => {
    const next = { ...draft, ...part };
    setDraft(next);
    engine.appealDrafts.set(key, next); // switching chat and back keeps it
    if (clear && errors[clear]) setErrors((e) => ({ ...e, [clear]: undefined }));
  };
  const showErrors = (e: Errors) => {
    setErrors(e);
    (e.accountId ? idRef : e.reason ? reasonRef : e.email ? emailRef : null)?.current?.focus();
  };

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (sending) return;
    const e: Errors = {};
    if (!draft.accountId.trim()) e.accountId = "Enter your ad account ID.";
    if (!draft.reason.trim()) e.reason = "Tell us why, so our team can review it.";
    if (draft.email.trim() && !EMAIL.test(draft.email.trim())) e.email = "Enter an email like name@company.com, or leave it empty.";
    if (Object.keys(e).length > 0) { showErrors(e); return; }
    if (draft.files.some((f) => f.error)) { showErrors({ form: "Remove the file marked in red first." }); return; }
    setErrors({});
    setSending(true);
    const r = await engine.sendAppeal(itemId, draft);
    if (r === "ok") return; // the form is replaced by the sent appeal
    setSending(false);
    if (r === "not_found") showErrors({ accountId: "We can't find a block on this ID. Check it and try again." });
    else if (r === "already_appealed") showErrors({ accountId: "This block has already been appealed. You can appeal each block once." });
    else showErrors({ form: "Your appeal wasn't sent. Check your connection and try again." });
  }

  return (
    <form className={s.form} onSubmit={submit} noValidate aria-label="Appeal a block" data-appeal-form>
      <Input ref={idRef} label="Ad account ID" placeholder="e.g. AC-10820" value={draft.accountId} autoComplete="off" spellCheck={false}
        error={errors.accountId} onChange={(e) => change({ accountId: e.target.value }, "accountId")} />
      <div className={s.field}>
        <label htmlFor={`${uid}-r`} className={s.label}>Why should the block be lifted?</label>
        <textarea ref={reasonRef} id={`${uid}-r`} className={[s.text, errors.reason && s.invalid].filter(Boolean).join(" ")} rows={3} maxLength={2000}
          placeholder="e.g. what you changed" value={draft.reason} aria-invalid={errors.reason ? true : undefined}
          aria-describedby={errors.reason ? `${uid}-re` : undefined} onChange={(e) => change({ reason: e.target.value }, "reason")} />
        {errors.reason && <FieldError id={`${uid}-re`}>{errors.reason}</FieldError>}
      </div>
      <div className={s.field} role="group" aria-labelledby={`${uid}-p`}>
        <span id={`${uid}-p`} className={s.label}>Proof (optional)</span>
        <FileList files={draft.files} onRemove={(id) => change({ files: draft.files.filter((f) => f.id !== id) }, "form")} />
        <FilePicker onPick={(f) => change({ files: [...draft.files, ...f] })}>{draft.files.length > 0 ? "Add another file" : "Add screenshots or documents"}</FilePicker>
      </div>
      <Input ref={emailRef} label="Email (optional)" type="email" inputMode="email" autoComplete="email" placeholder="name@company.com" value={draft.email}
        hint="We'll send the decision here too." error={errors.email} onChange={(e) => change({ email: e.target.value }, "email")} />
      <p className={s.note}>You can appeal this block once, so add any screenshots or documents before you send it.</p>
      {errors.form && <FieldError>{errors.form}</FieldError>}
      <div className={p.replies}>
        <button type="submit" className={p.replyPrimary} aria-disabled={sending || undefined}>{sending ? "Sending…" : "Send appeal"}</button>
        {!sending && <button type="button" className={p.replySecondary} onClick={() => engine.cancelAppeal(itemId)}>Cancel</button>}
      </div>
    </form>
  );
}

function FieldError({ id, children }: { id?: string; children: string }) {
  return <p id={id} className={s.error} role="alert"><AlertIcon size={14} />{children}</p>;
}

export function FileList({ files, onRemove }: { files: PickedFile[]; onRemove: (id: string) => void }) {
  if (files.length === 0) return null;
  return (
    <ul className={s.files}>
      {files.map((f) => (
        <li key={f.id}>
          <span className={[s.file, f.error && s.invalid].filter(Boolean).join(" ")}>
            <FileTextIcon size={16} /><span className={s.fileName}>{f.file.name}</span>
            <button type="button" className={s.fileRemove} onClick={() => onRemove(f.id)} aria-label={`Remove ${f.file.name}`}><XIcon size={14} /></button>
          </span>
          {f.error && <FieldError>{f.error}</FieldError>}
        </li>
      ))}
    </ul>
  );
}

/** Opens the file window. With text = a link-like button (form); without = the paperclip (message box). */
export function FilePicker({ onPick, children }: { onPick: (files: PickedFile[]) => void; children?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" multiple accept={FILE_ACCEPT} hidden tabIndex={-1}
        onChange={(e) => { if (e.target.files) onPick(pickFiles(e.target.files)); e.target.value = ""; }} />
      <button type="button" className={children ? s.add : s.clip} onClick={() => input.current?.click()}
        aria-label={children ? undefined : "Attach files"} title={children ? undefined : "Attach files"}>
        <PaperclipIcon size={children ? 14 : 18} />{children}
      </button>
    </>
  );
}

/** The sent appeal: its status and what they sent, in one card in the chat (style B, picked by the user 2026-12-24).
 *  Updates in place when the decision comes. */
export function AppealCard({ appeal }: { appeal: SentAppeal }) {
  const done = isDecided(appeal);
  const unblocked = appeal.status === "unblocked";
  const due = decideBy(appeal.sentAt);
  return (
    <section className={s.card} aria-label={`Appeal for ${appeal.accountId}`}>
      <div className={s.cardHead} data-status={done ? appeal.status : "in_review"}>
        <span className={s.cardIcon} aria-hidden="true">
          {!done ? <ClockIcon size={16} /> : unblocked ? <CheckCircleIcon size={16} /> : <BanIcon size={16} />}
        </span>
        <div>
          <p className={s.cardTitle}>{!done ? "In review" : unblocked ? "Account unblocked" : "Account stays blocked"}</p>
          <p className={s.cardSub}>
            {done ? `Final decision · ${dayLong(appeal.decidedAt ?? appeal.sentAt)}`
              : due.getTime() < Date.now() ? "This is taking longer than planned. We're still reviewing it."
              : `Decision by ${dayLong(due)}`}
          </p>
          {appeal.status === "kept_blocked" && appeal.decisionReason && <p className={s.cardReason}>Reason: {appeal.decisionReason}</p>}
        </div>
      </div>
      <div className={s.sent}>
        <p className={s.cardSub}>What you sent · {dayShort(appeal.sentAt)}</p>
        <p className={s.sentText}>{appeal.explanation}</p>
        {appeal.files.length > 0 && (
          <ul className={s.sentFiles}>{appeal.files.map((n, i) => <li key={i}><FileTextIcon size={14} />{n}</li>)}</ul>
        )}
      </div>
    </section>
  );
}
