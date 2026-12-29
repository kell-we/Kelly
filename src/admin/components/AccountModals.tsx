import { useEffect, useId, useState } from "react";
import { Button } from "@shared/components";
import type { Agent } from "@shared/types";
import { Modal } from "./Modal";
import { WorkButton } from "./WorkButton";
import s from "./LibraryForm.module.css";

type Role = "admin" | "agent";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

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

/** Admins only: a new staff account. It shows as Invited until the person's first sign-in. */
export function CreateAccountModal({ open, takenEmails, onClose, onCreate }: {
  open: boolean; takenEmails: string[]; onClose: () => void;
  onCreate: (v: { firstName: string; email: string; role: Role }) => Promise<void>;
}) {
  const [firstName, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("agent");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  useEffect(() => { if (open) { setName(""); setEmail(""); setRole("agent"); setError(null); } }, [open]);

  async function save() {
    const value = email.trim().toLowerCase();
    if (!firstName.trim()) { setError("Enter their name."); return; }
    if (!EMAIL.test(value)) { setError("Enter an email like name@ecomdy.example."); return; }
    if (takenEmails.includes(value)) { setError("This email already has an account."); return; }
    setBusy(true);
    try { await onCreate({ firstName: firstName.trim(), email: value, role }); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} title="Create account" onClose={onClose}
      actions={<><Button variant="secondary" onClick={onClose}>Cancel</Button><WorkButton loading={busy} loadingLabel="Creating…" onClick={save}>Create account</WorkButton></>}>
      <div className={s.form}>
        <p className={s.intro}>They sign in with this email and a one-time code. No password needed.</p>
        <div className={s.field}>
          <label htmlFor={`${id}-n`} className="admin-label">Name</label>
          <input id={`${id}-n`} className={s.line} value={firstName} maxLength={40} placeholder="e.g. Trang" onChange={(e) => { setName(e.target.value); setError(null); }} />
        </div>
        <div className={s.field}>
          <label htmlFor={`${id}-e`} className="admin-label">Work email</label>
          <input id={`${id}-e`} type="email" className={s.line} value={email} placeholder="name@ecomdy.example" onChange={(e) => { setEmail(e.target.value); setError(null); }}
            onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
        </div>
        <RolePick value={role} onChange={setRole} />
        {error && <p className={s.error} role="alert">⚠ {error}</p>}
      </div>
    </Modal>
  );
}

/** Admins only: change a role, or give someone the Team leader job. */
export function EditAccountModal({ agent, isMe, isLeader, leaderName, onClose, onSave }: {
  agent: Agent | null; isMe: boolean; isLeader: boolean; leaderName: string;
  onClose: () => void; onSave: (role: Role, lead: boolean) => Promise<void>;
}) {
  const [role, setRole] = useState<Role>("agent");
  const [lead, setLead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (agent) { setRole(agent.role ?? "agent"); setLead(isLeader); setError(null); } }, [agent]); // eslint-disable-line
  const invited = agent?.status === "invited";

  async function save() {
    setBusy(true);
    try { await onSave(role, lead); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }

  return (
    <Modal open={agent !== null} title={`Edit ${agent?.firstName ?? "account"}`} onClose={onClose}
      actions={<><Button variant="secondary" onClick={onClose}>Cancel</Button><WorkButton loading={busy} loadingLabel="Saving…" onClick={save}>Save</WorkButton></>}>
      <div className={s.form}>
        <RolePick value={role} onChange={setRole} disabled={isMe} />
        {isMe && <p className={s.hint}>You can't change your own role. Ask another Admin.</p>}
        <label className={s.toggle}>
          <input type="checkbox" checked={lead} disabled={isLeader || invited} onChange={(e) => setLead(e.target.checked)} />
          <strong>Team leader</strong>
        </label>
        <p className={s.hint}>
          {isLeader ? "To change the team leader, edit the person who should take over."
            : invited ? "They need to sign in once before they can be team leader."
            : `The only person who can reassign requests. This replaces ${leaderName}.`}
        </p>
        {error && <p className={s.error} role="alert">⚠ {error}</p>}
      </div>
    </Modal>
  );
}
