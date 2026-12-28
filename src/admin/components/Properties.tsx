import { useEffect, useId, useState, type ReactNode } from "react";
import { Button } from "@shared/components";
import type { Conversation } from "@shared/types";
import { can } from "../lib/actions";
import { me } from "../lib/me";
import { dayKey, morningOf, quickPicks, reminderOf, reminderText, setReminder } from "../lib/reminders";
import type { InboxRow } from "../lib/requests";
import { dueDateText, fullDateText } from "../lib/time";
import { DueText } from "./DueCell";
import { icons } from "./icons";
import { UrgencyPick } from "./ListTools";
import { Menu, type MenuAt, type MenuItem } from "./Menu";
import { Modal } from "./Modal";
import { OwnerName } from "./OwnerName";
import { under, type RequestActions } from "./RequestActions";
import { showToast } from "./Toasts";
import { WorkButton } from "./WorkButton";
import s from "./Properties.module.css";

/**
 * Request page, top of the right column: Urgency (and why), Owner, Reply due (Decide by on appeals; Solved on
 * once solved), each with an icon. The status is in the top card only.
 * Urgency opens the same picker as the lists; the due date is worked out from the urgency, so it's read-only.
 * Reassign (new owner + reason) lives here and nowhere else: a link next to the owner, for the team leader only.
 * While the request is Waiting for customer and this side handles it: Remind me (lib/reminders), a personal nudge only.
 */
export function Properties({ c, row, ra, due, urgencyReason, solvedAt, mine }: {
  c: Conversation; row: InboxRow; ra: RequestActions; due: Parameters<typeof DueText>[0];
  /** Why it has this urgency: "Account blocked or suspended", or "Changed by Linh". */
  urgencyReason: string;
  /** When it was solved; null while it's open. */
  solvedAt: Date | null; mine: boolean;
}) {
  const allowed = can(c);
  return (
    <section className="admin-card" aria-labelledby="props-title" data-properties>
      <div className={s.box}>
        <h2 id="props-title" className={s.title}>Properties</h2>
        <dl className={s.list}>
          <Prop icon={icons.urgency} label="Urgency">
            <UrgencyPick c={c} row={row} ra={ra} />
            <span className={s.reason}>{urgencyReason}</span>
          </Prop>
          <Prop icon={icons.owner} label="Owner">
            <span className={s.owner}>
              <OwnerName row={row} />
              {allowed.reassign && <button type="button" className={s.reassign} aria-haspopup="dialog" data-reassign onClick={() => ra.reassign(c)}>Reassign</button>}
            </span>
          </Prop>
          {solvedAt ? (
            <Prop icon={icons.solve} label="Solved on"><DueText text={dueDateText(solvedAt)} full={fullDateText(solvedAt)} /></Prop>
          ) : (
            <Prop icon={icons.due} label={c.appealId ? "Decide by" : "Reply due"}>
              <span data-hint="Set by the urgency. Read-only."><DueText {...due} /></span>
            </Prop>
          )}
          {mine && row.status === "waiting" && <RemindMe c={c} />}
        </dl>
      </div>
    </section>
  );
}

function Prop({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className={s.row}>
      <dt><span className={s.icon} aria-hidden="true">{icon}</span>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function RemindMe({ c }: { c: Conversation }) {
  const [menu, setMenu] = useState<MenuAt | null>(null);
  const [custom, setCustom] = useState(false);
  const now = new Date();
  const set = reminderOf(me.agentId, c.id);

  function save(at: Date | null) {
    const undo = setReminder(me.agentId, c.id, at);
    showToast({
      kind: "ok",
      content: at ? `Reminder set for ${reminderText(at)}. You get a notification if the customer hasn't answered.` : "Reminder removed.",
      action: { label: "Undo", onClick: undo },
    });
  }
  const items: MenuItem[] = [
    ...quickPicks(now).map((q) => ({ id: q.id, label: q.label, note: reminderText(q.at), checked: set?.getTime() === q.at.getTime(), onPick: () => save(q.at) })),
    { id: "custom", label: "Custom…", line: true, onPick: () => setCustom(true) },
    ...(set ? [{ id: "remove", label: "Remove reminder", onPick: () => save(null) }] : []),
  ];
  return (
    <Prop icon={icons.remind} label="Remind me">
      <button type="button" className={s.remind} aria-haspopup="menu" data-remind onClick={(e) => setMenu(under(e.currentTarget))}>
        {set ? reminderText(set) : "Pick a day"}<span className="sr-only">. {set ? "Change the reminder" : "Remind me about this request"}</span>
      </button>
      {menu && <Menu at={menu} label="Remind me" items={items} onClose={() => setMenu(null)} />}
      <CustomDate open={custom} min={dayKey(now, 1)} onClose={() => setCustom(false)} onSave={(day) => { setCustom(false); save(morningOf(day)); }} />
    </Prop>
  );
}

function CustomDate({ open, min, onClose, onSave }: { open: boolean; min: string; onClose: () => void; onSave: (day: string) => void }) {
  const id = useId();
  const [day, setDay] = useState(min);
  const [error, setError] = useState(false);
  useEffect(() => { if (open) { setDay(min); setError(false); } }, [open, min]);
  return (
    <Modal open={open} title="Remind me on" onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <WorkButton onClick={() => (day && day >= min ? onSave(day) : setError(true))}>Set reminder</WorkButton>
        </>
      }>
      <label htmlFor={id} className="admin-label">Day</label>
      <input id={id} type="date" className={s.date} min={min} value={day} data-autofocus aria-describedby={`${id}-hint`} aria-invalid={error || undefined}
        onChange={(e) => { setDay(e.target.value); setError(false); }} />
      <p id={`${id}-hint`} className={s.hint}>You get a notification at 9:00 AM. The reply time doesn't change.</p>
      {error && <p className={s.error} role="alert">⚠ Pick a day from tomorrow on.</p>}
    </Modal>
  );
}
