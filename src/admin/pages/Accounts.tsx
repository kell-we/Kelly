import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "@shared/components";
import { api } from "@shared/api";
import type { Agent } from "@shared/types";
import { CreateAccountModal, EditAccountModal } from "../components/AccountModals";
import { Cut } from "../components/Cut";
import { RemoveTeammateModal } from "../components/RemoveTeammateModal";
import { useToast } from "../components/Toasts";
import { me } from "../lib/me";
import { useEntrance } from "../lib/motion";
import { leaderOf } from "../lib/owners";
import { useSession } from "../lib/session";
import { teamWithLocal } from "../lib/settings";
import { openRequestsOf, team as teamActions, useRequestsVersion } from "../lib/store";
import s from "./Settings.module.css";

/** What each role can do: Agent, Team leader (extra job), Admin. */
const CAN: [string, boolean, boolean, boolean][] = [
  ["Reply and solve requests", true, true, true],
  ["Reassign a request (with a reason)", false, true, false],
  ["Create, edit and remove accounts", false, false, true],
  ["Choose the team leader", false, false, true],
  ["Change settings", false, false, true],
];

/** Accounts (Admins only): who can sign in, their role, and who the Team leader is. Its own page, not part of Settings. */
export function Accounts() {
  const session = useSession();
  if (session && session.role !== "admin") {
    return (
      <main className={s.page}>
        <h1>Accounts</h1>
        <div className={s.card} role="note"><p className={s.strong}>Only Admins can manage accounts.</p></div>
      </main>
    );
  }
  return <AccountsPage />;
}

function AccountsPage() {
  const [people, setPeople] = useState<Agent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const entrance = useEntrance(people !== null || failed);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  useToast(notice, (n) => ({ kind: n.kind, content: n.text }));
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [removing, setRemoving] = useState<{ agent: Agent; openCount: number | null } | null>(null);
  const [tries, setTries] = useState(0);

  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    api.listTeam(me).then((t) => { if (live) { setPeople(t); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [version, tries]);

  async function askRemove(agent: Agent) {
    setNotice(null);
    setRemoving({ agent, openCount: agent.status === "invited" ? 0 : null });
    if (agent.status === "invited") return;
    try {
      const open = await openRequestsOf(agent.id);
      setRemoving((r) => (r && r.agent.id === agent.id ? { ...r, openCount: open.length } : r));
    } catch {
      setRemoving((r) => (r && r.agent.id === agent.id ? { ...r, openCount: 0 } : r));
    }
  }

  async function remove() {
    if (!removing) return;
    const { agent } = removing;
    const moved = await teamActions.remove(agent);
    setRemoving(null);
    setNotice({
      kind: "ok",
      text: agent.status === "invited"
        ? `Invite to ${agent.email} cancelled.`
        : `${agent.firstName} removed.${moved ? ` ${moved} open ${moved === 1 ? "request is" : "requests are"} auto-assigned to the least busy teammate.` : ""}`,
    });
  }

  const team = teamWithLocal(people ?? [], me);
  const leaderId = leaderOf("ecomdy");
  const leaderName = team.find((a) => a.id === leaderId)?.firstName ?? "the current one";

  return (
    <main className={s.page} {...entrance.attrs}>
      <header className={s.header}>
        <div className="enter-title">
          <h1>Accounts</h1>
          <p className={s.lead}>Only people on this list can sign in.</p>
        </div>
        <Button onClick={() => { setNotice(null); setInviteOpen(true); }}>Create account</Button>
      </header>

      {failed && !people && (
        <div className={s.error} role="alert">
          <p>⚠ Couldn't load accounts.</p>
          <Button variant="secondary" onClick={() => setTries((n) => n + 1)}>Try again</Button>
        </div>
      )}
      {!people && !failed && <p role="status">Loading accounts…</p>}

      {people && (
        <>
          {/* 1. Accounts */}
          <section className={`${s.card} enter`} style={enterAt(120)} aria-labelledby="team-title">
            <div className={s.cardHead}>
              <h2 id="team-title">People <span className={s.muted}>{team.length}</span></h2>
            </div>
            <div className="admin-table-card">
            <table className={`admin-table ${s.table}`}>
              <caption className="sr-only">Accounts</caption>
              <colgroup><col style={{ width: "26%" }} /><col style={{ width: "28%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /><col style={{ width: "22%" }} /></colgroup>
              <thead>
                <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {team.map((a) => (
                  <tr key={a.id}>
                    <td className={s.strong}>{a.firstName}{a.id === me.agentId && <span className={s.muted}> (you)</span>}{a.id === leaderId && <> <span className={s.tagLeader}>Team leader</span></>}</td>
                    <td><Cut className={s.email} tab>{a.email ?? "—"}</Cut></td>
                    <td>{a.role === "admin" ? "Admin" : "Agent"}</td>
                    <td><span className={a.status === "invited" ? s.tagInvited : s.tagActive}>{a.status === "invited" ? "Invited" : "Active"}</span></td>
                    <td className={s.actionCell}>
                      <span className={s.rowActions}>
                        <Button variant="secondary" className={s.small} onClick={() => setEditing(a)} aria-label={`Edit ${a.firstName}`}>Edit</Button>
                        {a.id !== me.agentId && a.id !== leaderId && <Button variant="secondary" className={s.small} onClick={() => askRemove(a)} aria-label={`Remove ${a.firstName}`}>Remove</Button>}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>

          <section className={`${s.card} enter`} style={enterAt(140)} aria-labelledby="who-title">
            <div>
              <h2 id="who-title">Who can do what</h2>
              <p className={s.cardNote}>Team leader is an extra job, not a role. One person has it at a time.</p>
            </div>
            <div className="admin-table-card">
            <table className={`admin-table ${s.table} ${s.canTable}`}>
              <caption className="sr-only">What each role can do</caption>
              <colgroup><col style={{ width: "46%" }} /><col style={{ width: "18%" }} /><col style={{ width: "18%" }} /><col style={{ width: "18%" }} /></colgroup>
              <thead><tr><th scope="col">Action</th><th scope="col">Agent</th><th scope="col">Team leader</th><th scope="col">Admin</th></tr></thead>
              <tbody>
                {CAN.map(([what, ...who]) => (
                  <tr key={what}><td className={s.strong}>{what}</td>{who.map((ok, i) => <td key={i}>{ok ? <span className={s.yes}>✓ Yes</span> : <span className={s.muted}>No</span>}</td>)}</tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>

          <CreateAccountModal
            open={inviteOpen}
            takenEmails={team.flatMap((a) => (a.email ? [a.email.toLowerCase()] : []))}
            onClose={() => setInviteOpen(false)}
            onCreate={async (v) => {
              const a = await teamActions.create(v);
              setInviteOpen(false);
              setNotice({ kind: "ok", text: `Account created for ${a.firstName}. They show as Invited until they sign in.` });
            }}
          />
          <EditAccountModal
            agent={editing}
            isMe={editing?.id === me.agentId}
            isLeader={editing?.id === leaderId}
            leaderName={leaderName}
            onClose={() => setEditing(null)}
            onSave={async (role, lead) => {
              const a = editing!;
              if (role !== a.role) await teamActions.setRole(a, role);
              if (lead && a.id !== leaderId) await teamActions.makeLeader(a);
              setEditing(null);
              setNotice({ kind: "ok", text: `${a.firstName}'s account is updated.` });
            }}
          />
          <RemoveTeammateModal
            agent={removing?.agent ?? null}
            openCount={removing?.openCount ?? null}
            onClose={() => setRemoving(null)}
            onRemove={remove}
          />
        </>
      )}
    </main>
  );
}

/** One item's entrance delay (lib/motion useEntrance, theme.css .enter). */
const enterAt = (ms: number) => ({ "--enter-delay": `${ms}ms` }) as CSSProperties;
