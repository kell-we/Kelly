import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "@shared/components";
import type { AdminViewer } from "@shared/types";
import { Dropdown } from "./Dropdown";
import { LockIcon } from "./ListCells";
import {
  BOT_DISPLAY_NAME, QUESTION_LIMIT_MAX, QUESTION_LIMIT_MIN, chatbotSettingsErrors, getChatbotSettings, handOverLabels,
  saveChatbotSettings, type AskEmailWhen, type ChatbotSettings, type ChatbotTone,
} from "../lib/settings";
import s from "./ChatbotSettings.module.css";

/**
 * Chatbot knowledge → Chatbot settings tab. Four cards in one column (max 880px):
 * Conversation · Handing over to your team · Policy · After the chat.
 * Every setting is a row: bold label (+ grey help) on the left, the control on the right. Text areas are the
 * exception (label on top, full width under it); the topic chips sit under their label with "+ Add topic".
 * The values live in lib/settings, one set per partner and one for Ecomdy.
 *
 * The page keeps the form state (useChatbotSettingsForm) so it can ask "Discard your changes?" before another tab.
 * Changes are tracked against the saved values: while they differ, a save bar sticks to the bottom of the screen
 * (Discard · Save changes). Admins change it; Agents see it read only, like the Urgency rules.
 */
export function useChatbotSettingsForm(viewer: AdminViewer) {
  const [saved, setSaved] = useState(() => getChatbotSettings(viewer));
  const [draft, setDraft] = useState(() => getChatbotSettings(viewer));
  // The limit is typed as text so "" or "2" can show an error instead of jumping back.
  const [limitText, setLimitText] = useState(() => String(saved.questionLimit));
  const [showErrors, setShowErrors] = useState(false);
  const [savedToast, setSavedToast] = useState(0); // 0 = hidden; else a key, so a second save restarts it

  // Hide "Saved" after 2 seconds.
  useEffect(() => {
    if (!savedToast) return;
    const t = window.setTimeout(() => setSavedToast(0), 2000);
    return () => window.clearTimeout(t);
  }, [savedToast]);

  const current: ChatbotSettings = { ...draft, questionLimit: /^\d+$/.test(limitText.trim()) ? Number(limitText) : NaN };
  const errors = chatbotSettingsErrors(current);
  // Compare with the saved values: flip a toggle and back, and there's nothing to save.
  const changed = JSON.stringify({ ...current, questionLimit: limitText.trim() }) !== JSON.stringify({ ...saved, questionLimit: String(saved.questionLimit) });

  function update(patch: Partial<ChatbotSettings>) {
    setDraft((d) => ({ ...d, ...patch }));
  }

  /** Every value back to the saved one; the bar goes away. */
  function discard() {
    setDraft(saved);
    setLimitText(String(saved.questionLimit));
    setShowErrors(false);
  }

  function save() {
    if (Object.keys(errors).length) {
      setShowErrors(true);
      return;
    }
    saveChatbotSettings(viewer, current);
    const next = getChatbotSettings(viewer);
    setSaved(next);
    setDraft(next);
    setLimitText(String(next.questionLimit));
    setShowErrors(false);
    setSavedToast(Date.now());
  }

  return {
    draft, limitText, errors: showErrors ? errors : {}, changed, savedToast, save, discard, update, setLimitText,
  };
}

export type ChatbotSettingsForm = ReturnType<typeof useChatbotSettingsForm>;

const toneOptions: { value: ChatbotTone; label: string }[] = [
  { value: "friendly", label: "Friendly" },
  { value: "professional", label: "Professional" },
];

const emailOptions: { value: AskEmailWhen; label: string }[] = [
  { value: "handover", label: "Only when handing over to the team" },
  { value: "start", label: "At the start of the chat" },
];

export function ChatbotSettingsCards({ form, canEdit }: { form: ChatbotSettingsForm; canEdit: boolean }) {
  const { draft, errors, update } = form;
  const id = useId();
  const off = !canEdit;

  return (
    <div className={s.cards}>
      {off && <p className={s.readOnlyNote}><LockIcon /> Only admins can change these.</p>}

      {/* 1. Conversation */}
      <Card title="Conversation">
        <TextAreaRow label="Greeting" value={draft.greeting} disabled={off} error={errors.greeting}
          onChange={(v) => update({ greeting: v })} />
        <div className={s.row}>
          <span className={s.rowText}><span className={s.label} aria-hidden={off ? undefined : true}>Tone</span></span>
          <div className={s.control}>
            {off
              ? <span className={s.lockedValue}>{toneOptions.find((t) => t.value === draft.tone)!.label}</span>
              : <Dropdown label="Tone" value={draft.tone} options={toneOptions} onChange={(v) => update({ tone: v as ChatbotTone })} />}
          </div>
        </div>
        <ToggleRow label="Reply in the customer's language" checked={draft.replyInCustomerLanguage} disabled={off}
          onChange={(on) => update({ replyInCustomerLanguage: on })} />
      </Card>

      {/* 2. Handing over to your team */}
      <Card title="Handing over to your team">
        <div className={s.row}>
          <span className={s.rowText}>
            <label htmlFor={`${id}-limit`} className={s.label}>Question limit</label>
            <span id={`${id}-limit-help`} className={s.help}>
              How many questions a customer can ask in one chat. After that, the chatbot hands the chat to your team.
            </span>
          </span>
          <div className={s.control}>
            <input id={`${id}-limit`} type="number" inputMode="numeric" className={s.numberInput}
              min={QUESTION_LIMIT_MIN} max={QUESTION_LIMIT_MAX} step={1} value={form.limitText} disabled={off}
              aria-invalid={errors.questionLimit ? true : undefined}
              aria-describedby={`${id}-limit-help${errors.questionLimit ? ` ${id}-limit-err` : ""}`}
              onChange={(e) => form.setLimitText(e.target.value)} />
          </div>
          {errors.questionLimit && <p id={`${id}-limit-err`} className={s.error} role="alert">⚠ {errors.questionLimit}</p>}
        </div>
        <div className={s.group} role="group" aria-labelledby={`${id}-handover`}>
          <span id={`${id}-handover`} className={s.label}>Hand over straight away when</span>
          <div className={s.subRows}>
            {handOverLabels.map((h) => (
              <ToggleRow key={h.key} label={h.label} checked={draft.handOverWhen[h.key]} disabled={off}
                onChange={(on) => update({ handOverWhen: { ...draft.handOverWhen, [h.key]: on } })} />
            ))}
          </div>
        </div>
        <TextAreaRow label="Outside working hours message" value={draft.outsideHoursMessage} disabled={off}
          error={errors.outsideHoursMessage} onChange={(v) => update({ outsideHoursMessage: v })} />
      </Card>

      {/* 3. Policy */}
      <Card title="Policy">
        <ToggleRow label="Only answer from Chatbot knowledge" help="The chatbot won't guess answers that aren't in your knowledge."
          checked={draft.onlyFromKnowledge} disabled={off} onChange={(on) => update({ onlyFromKnowledge: on })} />
        <TopicChips topics={draft.alwaysHandOverTopics} disabled={off}
          onChange={(topics) => update({ alwaysHandOverTopics: topics })} />
        <LockedRow label="Bot replies show as" value={BOT_DISPLAY_NAME} />
        <LockedRow label="Never says it's a bot or a person" value="Always on" />
      </Card>

      {/* 4. After the chat */}
      <Card title="After the chat">
        <ToggleRow label="Ask for a rating when a request is solved" checked={draft.askRatingWhenSolved} disabled={off}
          onChange={(on) => update({ askRatingWhenSolved: on })} />
        <div className={s.row}>
          <span className={s.rowText}><span id={`${id}-email`} className={s.label}>Ask for an email</span></span>
          <div className={`${s.control} ${s.radios}`} role="radiogroup" aria-labelledby={`${id}-email`}>
            {emailOptions.map((o) => (
              <label key={o.value} className={s.radio}>
                <input type="radio" name={`${id}-email`} checked={draft.askEmail === o.value} disabled={off}
                  onChange={() => update({ askEmail: o.value })} />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      </Card>

      {/* Save bar: only while something differs from the saved values. Sticks to the bottom of the screen. */}
      {canEdit && form.changed && (
        <div className={s.saveBar} role="region" aria-label="Unsaved changes">
          <p className={s.saveText}><span className={s.dot} aria-hidden="true" />You have unsaved changes</p>
          <div className={s.saveActions}>
            <Button variant="secondary" onClick={form.discard}>Discard</Button>
            <Button onClick={form.save}>Save changes</Button>
          </div>
        </div>
      )}
      {form.savedToast > 0 && !form.changed && (
        <p key={form.savedToast} className={`${s.savedToast} motion-toast`} role="status">✓ Saved</p>
      )}
    </div>
  );
}

// ---------- Pieces ----------

function Card({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className={s.card} aria-labelledby={id}>
      <h2 id={id} className={s.cardTitle}>{title}</h2>
      <div className={s.rows}>{children}</div>
    </section>
  );
}

function ToggleRow({ label, help, checked, disabled, onChange }: {
  label: string; help?: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <div className={s.row}>
      <span className={s.rowText}>
        <span id={`${id}-l`} className={s.label}>{label}</span>
        {help && <span id={`${id}-h`} className={s.help}>{help}</span>}
      </span>
      <div className={s.control}>
        <button type="button" role="switch" aria-checked={checked} aria-labelledby={`${id}-l`}
          aria-describedby={help ? `${id}-h` : undefined} className={s.switch} disabled={disabled}
          onClick={() => onChange(!checked)}>
          <span className={s.switchText} aria-hidden="true">{checked ? "On" : "Off"}</span>
          <span className={s.knob} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function LockedRow({ label, value }: { label: string; value: string }) {
  return (
    <div className={s.row}>
      <span className={s.rowText}>
        <span className={`${s.label} ${s.lockedLabel}`}><LockIcon />{label}</span>
      </span>
      <div className={s.control}><span className={s.lockedValue}>{value}</span></div>
    </div>
  );
}

/** The only rows with the label on top: the text area runs full width under it. */
function TextAreaRow({ label, value, disabled, error, onChange }: {
  label: string; value: string; disabled?: boolean; error?: string; onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className={`${s.row} ${s.stacked}`}>
      <label htmlFor={id} className={s.label}>{label}</label>
      <textarea id={id} className={s.textarea} rows={2} value={value} disabled={disabled}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.value)} />
      {error && <p id={`${id}-err`} className={s.errorLeft} role="alert">⚠ {error}</p>}
    </div>
  );
}

/** "Always hand these to your team": chips under the label, "+ Add topic" on the same line (Enter adds, Esc cancels). */
function TopicChips({ topics, disabled, onChange }: { topics: string[]; disabled?: boolean; onChange: (topics: string[]) => void }) {
  const id = useId();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const focusAdd = () => requestAnimationFrame(() => document.getElementById(`${id}-add`)?.focus());

  function add() {
    const t = text.trim();
    if (!t) { setError("Write a topic."); return; }
    if (topics.some((x) => x.toLowerCase() === t.toLowerCase())) { setError(`“${t}” is already in the list.`); return; }
    onChange([...topics, t]);
    setText("");
    setError(null);
    setAdding(false);
    focusAdd();
  }

  function cancel() {
    setText("");
    setError(null);
    setAdding(false);
    focusAdd();
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") { e.preventDefault(); add(); }
    if (e.key === "Escape") { e.preventDefault(); cancel(); }
  }

  return (
    <div className={`${s.row} ${s.stacked}`}>
      <span id={`${id}-l`} className={s.label}>Always hand these to your team</span>
      <div className={s.chipLine}>
        <ul className={s.topics} aria-labelledby={`${id}-l`}>
          {topics.map((t) => (
            <li key={t} className={s.topic}>
              {t}
              {!disabled && (
                <button type="button" className={s.remove} aria-label={`Remove ${t}`}
                  onClick={() => onChange(topics.filter((x) => x !== t))}>×</button>
              )}
            </li>
          ))}
          {topics.length === 0 && <li className={s.help}>No topics yet.</li>}
        </ul>
        {!disabled && (adding ? (
          <span className={s.addRow}>
            <input className={s.topicInput} autoFocus value={text} placeholder="e.g. Invoices" aria-label="New topic"
              aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined}
              onChange={(e) => { setText(e.target.value); setError(null); }} onKeyDown={onKey} />
            <Button variant="secondary" className={s.small} onClick={add}>Add</Button>
            <Button variant="link" className={s.small} onClick={cancel}>Cancel</Button>
          </span>
        ) : (
          <Button id={`${id}-add`} variant="secondary" className={s.small} onClick={() => setAdding(true)}>+ Add topic</Button>
        ))}
      </div>
      {error && <p id={`${id}-err`} className={s.errorLeft} role="alert">⚠ {error}</p>}
    </div>
  );
}
