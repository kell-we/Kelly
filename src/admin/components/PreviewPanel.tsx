import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Button } from "@shared/components";
import type { Agent, Conversation, ID, Message, Partner } from "@shared/types";
import { can } from "../lib/actions";
import { api } from "../lib/adminApi";
import { me } from "../lib/me";
import { firstCustomerMessage, requestTitle, staffLabelForEcomdy, staffName, type InboxRow } from "../lib/requests";
import { dueDateText } from "../lib/time";
import { DueText } from "./DueCell";
import { icons } from "./icons";
import { OwnerPick, UrgencyPick } from "./ListTools";
import { themeRoot } from "./Menu";
import type { RequestActions } from "./RequestActions";
import { StatusPill } from "./StatusPill";
import { WorkButton } from "./WorkButton";
import s from "./PreviewPanel.module.css";

const LAST = 4;

/**
 * Preview: a 480px side panel over the list (Inbox, Escalated, Appeals), so you can read a request and act on it
 * without leaving the list. The list stays usable: Preview on another row swaps what's here. Esc or × closes it.
 * Shows only what the request page shows this person: no internal notes here, and staff names follow the same privacy rules.
 */
export function PreviewPanel({ c, row, team, ra, href, from, due, onClose }: {
  c: Conversation; row: InboxRow; team: Agent[]; ra: RequestActions;
  href: string;
  /** The list's filters, so the request page's Back returns to them. */
  from: string;
  /** Appeals: their Decide by text. */
  due?: Parameters<typeof DueText>[0];
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const partnerCustomer = me.side === "ecomdy" && c.partnerId !== null && !c.appealId;
  const [who, setWho] = useState<{ agents: Agent[]; partners: Partner[] } | null>(null);
  useEffect(() => {
    if (!partnerCustomer || who) return;
    let live = true;
    Promise.all([api.listAgents(), api.listPartners()]).then(([agents, partners]) => { if (live) setWho({ agents, partners }); }).catch(() => { /* names fall back to "Staff" */ });
    return () => { live = false; };
  }, [partnerCustomer, who]);
  // Focus goes to the panel when it opens (not when it swaps), so Esc and Tab work from here.
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (bodyRef.current) bodyRef.current.scrollTop = 0; }, [c.id]);

  const allowed = can(c);
  const sender = (m: Message) =>
    m.from === "customer" ? "Customer" : m.from === "bot" ? "Chatbot"
    : partnerCustomer ? staffLabelForEcomdy(me, m.agentId as ID, who?.agents ?? team, who?.partners ?? []) : staffName(me, m.agentId, team);
  const last = c.messages.slice(-LAST);
  const earlier = c.messages.length - last.length;
  const first = firstCustomerMessage(c);

  return createPortal(
    <aside ref={ref} className={s.panel} tabIndex={-1} role="dialog" aria-label={`Preview of request #${c.id}`} data-preview-panel>
      <header className={s.head}>
        <div className={s.headTop}>
          <span className={s.id}>#{c.id}</span>
          <StatusPill status={row.status} note={row.accountNote} full />
          <button type="button" className={s.close} aria-label="Close preview" data-hint="Close" data-hint-key="Esc" onClick={onClose}>{icons.close}</button>
        </div>
        <h2 className={s.title}><Link to={href} state={{ from }}>{row.title}</Link></h2>
        <dl className={s.facts}>
          <div><dt>Urgency</dt><dd><UrgencyPick c={c} row={row} ra={ra} /></dd></div>
          <div><dt>Owner</dt><dd><OwnerPick c={c} row={row} ra={ra} /></dd></div>
          <div><dt>{c.appealId ? "Decide by" : "Reply due"}</dt><dd>{row.done ? "Solved" : <DueText {...(due ?? { row })} />}</dd></div>
        </dl>
      </header>
      <div ref={bodyRef} className={s.body} tabIndex={0} aria-label="Summary and last messages, scrollable">
        <section className={s.summary}>
          <h3 className="admin-label">Chatbot summary</h3>
          <p>{c.summary || <><strong>{requestTitle(c)}</strong>{first && <> · “{first}”</>}</>}</p>
        </section>
        <h3 className={s.label}>Last messages</h3>
        {earlier > 0 && <Link to={href} state={{ from }} className={s.earlier}>{earlier} earlier {earlier === 1 ? "message" : "messages"}: open the request</Link>}
        <ul className={s.messages}>
          {last.map((m) => (
            <li key={m.id} className={`${s.message} ${s[m.from]}`}>
              <span className={s.sender}>{sender(m)} · {dueDateText(m.sentAt)}</span>
              <span className={s.bubble}>{m.text}</span>
              {m.attachments?.map((f) => <span key={f.id} className={s.file}>{f.fileName}</span>)}
            </li>
          ))}
        </ul>
      </div>
      <footer className={s.foot}>
        {allowed.assignMe && <Button variant="secondary" onClick={() => ra.assignMe([c])}>Assign to me</Button>}
        {allowed.solve && (
          <WorkButton variant="secondary" loading={ra.busy.has(c.id)} disabled={Boolean(allowed.solveOff)} title={allowed.solveOff} onClick={() => ra.solve([c])}>Solve</WorkButton>
        )}
        <span className={s.space} />
        <Link to={href} state={{ from }} className={s.openBtn}>{c.appealId && !row.done ? "Open to decide" : "Open request"}</Link>
        {allowed.solveOff && <p className={s.off}>Solve unlocks after you reply to the customer.</p>}
      </footer>
    </aside>,
    themeRoot(),
  );
}
