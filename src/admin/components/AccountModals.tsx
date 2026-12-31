import { useEffect, useId, useState, type ReactNode } from "react";
import { Button } from "@shared/components";
import type { Agent, ID, Partner } from "@shared/types";
import { NAME_MAX, whyNotLeave, type NewAccount, type Role } from "../lib/accounts";
import { isActiveMember } from "../lib/settings";
import { Dropdown } from "./Dropdown";
import { Modal } from "./Modal";
import { WorkButton } from "./WorkButton";
import s from "./LibraryForm.module.css";

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/** Busy + error around one save. The rules are checked in lib/accounts: what it throws is shown in the dialog. */
function useSave(run: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try { await run(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return { busy, error, save, clear: () => setError(null) };
}

/** Keeps the last person while the dialog fades out, so its text doesn't blink away. */
function useLast<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}

const ErrorLine = ({ text }: { text: string | null }) => (text ? <p className={s.error} role="alert">⚠ {text}</p> : null);

function NameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className={s.field}>
      <label htmlFor={id} className="admin-label">Name</label>
      <input id={id} className={s.line} value={value} maxLength={NAME_MAX} placeholder="e.g. Trang" onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function RolePick({ value, onChange, disabled }: { value: Role; onChange: (r: Role) => void; disabled?: boolean }) {
  const name = useId();
  return (
    <fieldset className={s.choices} disabled={disabled}>
      <legend className="admin-label">Role</legend>
      <label className={s.choice}>
        <input type="radio" name={name} checked={value === "agent"} onChange={() => onChange("agent")} />
        <span><strong>Agent</strong> <span className={s.hint}>Replies to and solves requests.</span></span>
      </label>
      <label className={s.choice}>
        <input type="radio" name={name} checked={value === "admin"} onChange={() => onChange("admin")} />
        <span><strong>Admin</strong> <span className={s.hint}>Also creates accounts and changes settings.</span></span>
      </label>
    </fieldset>
  );
}

/** The Company list's last option: a company that isn't there yet. */
const NEW_COMPANY = "new";

/** A new account: the type first, then the rest. A partner's team leader (`own`) only fills in name and email. It shows as Invited until the person's first sign-in. */
export function CreateAccountModal({ open, partners, own, onClose, onCreate }: {
  open: boolean; partners: Partner[]; /** The one company a partner's team leader can add people to. null = an Ecomdy Admin. */ own: Partner | null; onClose: () => void;
  onCreate: (v: NewAccount) => Promise<void>;
}) {
  const [firstName, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("agent");
  const [type, setType] = useState<Agent["team"]>("ecomdy");
  const [partnerId, setPartnerId] = useState<ID>("");
  const [newCompany, setNewCompany] = useState("");
  const isNew = partnerId === NEW_COMPANY;
  const { busy, error, save, clear } = useSave(() => onCreate(
    own ? { type: "partner", firstName, email, partnerId: own.id }
      : type === "ecomdy" ? { type, firstName, email, role }
      : isNew ? { type, firstName, email, newCompany }
      : { type, firstName, email, partnerId }));
  const typeName = useId();
  const id = useId();
  useEffect(() => { if (open) { setName(""); setEmail(""); setRole("agent"); setType("ecomdy"); setPartnerId(""); setNewCompany(""); clear(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal open={open} title="Create account" onClose={onClose}
      actions={<><Button variant="secondary" onClick={onClose}>Cancel</Button><WorkButton loading={busy} loadingLabel="Creating…" onClick={save}>Create account</WorkButton></>}>
      <div className={s.form}>
        <p className={s.intro}>They sign in with this email and a one-time code. No password needed.</p>
        {!own && <fieldset className={s.choices}>
          <legend className="admin-label">Account type</legend>
          <label className={s.choice}>
            <input type="radio" name={typeName} checked={type === "ecomdy"} onChange={() => { setType("ecomdy"); clear(); }} />
            <span><strong>Ecomdy staff</strong> <span className={s.hint}>Ecomdy's customers and escalated requests.</span></span>
          </label>
          <label className={s.choice}>
            <input type="radio" name={typeName} checked={type === "partner"} onChange={() => { setType("partner"); clear(); }} />
            <span><strong>Partner</strong> <span className={s.hint}>Only their own company's requests.</span></span>
          </label>
        </fieldset>}
        <NameField value={firstName} onChange={(v) => { setName(v); clear(); }} />
        <div className={s.field}>
          <label htmlFor={id} className="admin-label">Work email</label>
          <input id={id} type="email" className={s.line} value={email} placeholder={own || type === "partner" ? "name@company.com" : "name@ecomdy.example"} onChange={(e) => { setEmail(e.target.value); clear(); }}
            onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
        </div>
        {own ? null : type === "ecomdy" ? <RolePick value={role} onChange={setRole} /> : (<>
          <Dropdown label="Company" value={partnerId} onChange={(v) => { setPartnerId(v); clear(); }}
            options={[{ value: "", label: "Choose a company" }, ...partners.map((p) => ({ value: p.id, label: p.name })), { value: NEW_COMPANY, label: "New company…" }]} />
          {isNew && (
            <div className={s.field}>
              <label htmlFor={`${id}-c`} className="admin-label">Company name</label>
              <input id={`${id}-c`} className={s.line} value={newCompany} maxLength={NAME_MAX} placeholder="e.g. Lotus Media" onChange={(e) => { setNewCompany(e.target.value); clear(); }} />
              <p className={s.hint}>This person becomes its first team leader.</p>
            </div>
          )}
        </>)}
        <p className={s.hint}>{own ? `They join ${own.name} and only see its requests.` : `The type${type === "partner" ? " and company" : ""} can't be changed later.`}</p>
        <ErrorLine text={error} />
      </div>
    </Modal>
  );
}

/**
 * Correct a name, change a role, or give someone the team leader job (Ecomdy's, or their company's).
 * A partner's team leader (`ownCompany`): the name, and handing on their own job. That asks first, on top of this window.
 */
export function EditAccountModal({ ownCompany, agent, company, isMe, isLeader, leaderName, onClose, onSave }: {
  ownCompany: boolean; agent: Agent | null; /** Partners only. They have no role. */ company: string | null; isMe: boolean; isLeader: boolean; /** Who has the job now, on their team. null = nobody. */ leaderName: string | null;
  onClose: () => void; onSave: (v: { firstName: string; role?: Role; leader?: boolean }) => Promise<void>;
}) {
  const [firstName, setName] = useState("");
  const [role, setRole] = useState<Role>("agent");
  const [leader, setLeader] = useState(false);
  const { busy, error, save, clear } = useSave(() => onSave(company ? { firstName, leader } : { firstName, role, leader }));
  const [asking, setAsking] = useState(false);
  const shown = useLast(agent);
  useEffect(() => {
    setAsking(false);
    if (!agent) return;
    setName(agent.firstName); setRole(agent.role ?? "agent"); setLeader(isLeader); clear();
  }, [agent]); // eslint-disable-line react-hooks/exhaustive-deps -- fill the form once, when it opens
  const partner = shown?.team === "partner";
  const canLead = !!shown && isActiveMember(shown);
  /** They'd give up their own job. An empty name is refused before asking. */
  const handsOver = ownCompany && leader && !isLeader && firstName.trim() !== "";

  return (<>
    <Modal open={agent !== null} title={`Edit ${shown?.firstName ?? "account"}`} onClose={onClose}
      actions={<><Button variant="secondary" onClick={onClose}>Cancel</Button><WorkButton loading={busy} loadingLabel="Saving…" onClick={handsOver ? () => setAsking(true) : save}>Save</WorkButton></>}>
      <div className={s.form}>
        <NameField value={firstName} onChange={(v) => { setName(v); clear(); }} />
        <p className={s.hint}>{shown?.email}{company && !ownCompany && ` · ${company}`}. {company && !ownCompany ? "The email and company" : "The email"} can't be changed.</p>
        {!partner && <>
        <RolePick value={role} onChange={(r) => { setRole(r); clear(); }} disabled={isMe} />
        {isMe && <p className={s.hint}>You can't change your own role. Ask another Admin.</p>}
        </>}
        <label className={s.toggle}>
          <input type="checkbox" checked={leader} disabled={isLeader || !canLead} onChange={(e) => { setLeader(e.target.checked); clear(); }} />
          <strong>Team leader</strong>{company && <span className={s.hint}> of {company}</span>}
        </label>
        <p className={s.hint}>
          {isLeader ? "To change the team leader, edit the person who should take over."
            : shown?.status === "invited" ? "They need to sign in once before they can be team leader."
            : shown?.status === "off" ? "Turn on this account before they can be team leader."
            : `${company ? `The only person at ${company} who can reassign requests and manage its accounts.` : "The only person at Ecomdy who can reassign requests."}${leaderName ? ` This replaces ${ownCompany ? "you" : leaderName}.` : ""}`}
        </p>
        {/* Not while the company has no team leader: then nobody there can. */}
        {company && !ownCompany && leaderName && canLead && <p className={s.hint}>{company} can also change this themselves.</p>}
        {/* No "⋯" menu for them: say why. */}
        {shown && whyNotLeave(shown) && <p className={s.hint}>{whyNotLeave(shown)}</p>}
        <ErrorLine text={error} />
      </div>
    </Modal>
    <Modal open={asking && agent !== null} title={`Make ${firstName.trim()} the team leader?`} onClose={() => { if (!busy) setAsking(false); }}
      actions={<><Button variant="secondary" onClick={() => setAsking(false)} disabled={busy}>Cancel</Button><WorkButton loading={busy} loadingLabel="Saving…" onClick={save}>Make team leader</WorkButton></>}>
      <div className={s.form}>
        <p className={s.intro}>You will no longer manage accounts or reassign requests.</p>
        <ErrorLine text={error} />
      </div>
    </Modal>
  </>);
}

export interface Leaving {
  kind: "off" | "remove";
  agent: Agent;
  /** The company, when they're its last active person. */
  lastAt: string | null;
  /** The company whose team leader they are. An Ecomdy Admin must pick a new one. */
  leads: string | null;
  /** Where they work: "Ecomdy" or the partner's name. */
  company: string;
  /** The open requests they own (`all` includes the appeals). null while counting. */
  open: { all: number; appeals: number } | null;
}

/** "Turn off" and "Remove" ask first, and say what happens to the person's open requests. */
export function LeaveModal({ ask, onClose, onConfirm }: {
  ask: Leaving | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const { busy, error, save, clear } = useSave(onConfirm);
  const shown = useLast(ask);
  useEffect(() => { if (ask) clear(); }, [ask?.agent.id, ask?.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const name = shown?.agent.firstName ?? "";
  const n = shown?.open?.all ?? null;
  const appeals = shown?.open?.appeals ?? 0;
  const go = (k: number, one: string, many: string) => `${k} open ${k === 1 ? one : many}`;
  const off = shown?.kind === "off";
  const invited = shown?.agent.status === "invited";

  let body: ReactNode;
  if (invited) body = <p className={s.intro}>{name} hasn't signed in yet, so no requests move. The invite to {shown?.agent.email} stops working.</p>;
  else body = (
    <>
      <p className={s.intro}>
        {off ? `${name} can't sign in and gets no new requests. You can turn the account on again later.`
          : `${name} can't sign in any more. This can't be undone. If they may come back, turn off the account instead.`}
      </p>
      <p className={s.intro}>
        {n === null ? "Checking their open requests…"
          : shown?.lastAt ? [
            `${name} is the last active person at ${shown.lastAt}.`,
            n === 0 && "They have no open requests now.",
            n > appeals && `${go(n - appeals, "request goes", "requests go")} to Ecomdy.`,
            appeals > 0 && `${go(appeals, "appeal goes", "appeals go")} to Ecomdy, and Ecomdy decides ${appeals === 1 ? "it" : "them"}.`,
            "New requests go to Ecomdy too, until someone there is active.",
          ].filter(Boolean).join(" ")
          : n === 0 ? `${name} has no open requests, so nothing moves.`
          : `${name}'s ${go(n, "request goes", "requests go")} to other active people at ${shown?.company}. This happens by itself.`}
      </p>
      {shown?.leads && <p className={s.intro}><strong>{name} is the team leader of {shown.leads} and loses this job.</strong> {shown.lastAt ? "You can pick a new one when someone there is active." : "Pick a new one afterwards."}</p>}
      <p className={s.hint}>Old messages keep their name.</p>
    </>
  );

  return (
    <Modal open={ask !== null} title={off ? `Turn off ${name}'s account?` : `Remove ${name}'s account?`} onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          {/* Danger style from the style guide (red border + text), like Keep block. */}
          <WorkButton variant="secondary" main className="admin-danger" loading={busy} loadingLabel={off ? "Turning off…" : "Removing…"} disabled={n === null} onClick={save}>
            {off ? "Turn off account" : "Remove account"}
          </WorkButton>
        </>
      }>
      <div className={s.form}>
        {body}
        <ErrorLine text={error} />
      </div>
    </Modal>
  );
}
