import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "@shared/components";
import type { Agent, ID, Partner } from "@shared/types";
import { CreateAccountModal, EditAccountModal, LeaveModal, type Leaving } from "../components/AccountModals";
import { CountBadge } from "../components/CountBadge";
import { Cut } from "../components/Cut";
import { icons } from "../components/icons";
import { Menu, type MenuAt, type MenuItem } from "../components/Menu";
import { underRight } from "../components/RequestActions";
import { useToast } from "../components/Toasts";
import { accountHistory, accounts, countOpenRequests, isLastOfPartner, listAccounts, whyNotLeave } from "../lib/accounts";
import { api } from "../lib/adminApi";
import { me } from "../lib/me";
import { useEntrance, useTabIndicator } from "../lib/motion";
import { leaderId } from "../lib/owners";
import { useSession } from "../lib/session";
import { useRequestsVersion } from "../lib/store";
import { dayText, dueDateText, fullDateText } from "../lib/time";
import list from "./Inbox.module.css";
import s from "./Settings.module.css";

/** What each can do: Partner, Agent, Team leader (extra job), Admin. */
const CAN: [string, boolean, boolean, boolean, boolean][] = [
  ["Reply and solve requests", true, true, true, true],
  ["Escalate to Ecomdy", true, false, false, false],
  ["Reassign a request (with a reason)", false, false, true, false],
  ["Create, edit, turn off and remove accounts", false, false, false, true],
  ["Choose the Team leader", false, false, false, true],
  ["Change settings", false, false, false, true],
];

type TabId = "all" | "ecomdy" | "partner";
const TABS: { id: TabId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ecomdy", label: "Ecomdy staff" },
  { id: "partner", label: "Partners" },
];

const plural = (n: number, one: string, many: string) => `${n} open ${n === 1 ? one : many}`;

const STATUS = {
  active: { label: "Active", tag: s.tagActive },
  invited: { label: "Invited", tag: s.tagInvited },
  off: { label: "Off", tag: s.tagOff },
};

/** The history shows this many until "Show all". */
const HISTORY_SHORT = 5;

/**
 * Accounts (Ecomdy Admins only): who can sign in (Ecomdy staff and partners), their role or company, and who the Team leader is.
 * The rules live in lib/accounts: this page only shows what it can and says why something can't be done.
 */
export function Accounts() {
  const session = useSession();
  if (session?.role !== "admin") {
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
  const [partners, setPartners] = useState<Partner[]>([]);
  const [tab, setTab] = useState<TabId>("all");
  const tabsRef = useTabIndicator(tab, people);
  const [failed, setFailed] = useState(false);
  const entrance = useEntrance(people !== null || failed);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  useToast(notice, (n) => ({ kind: n.kind, content: n.text }));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const [menu, setMenu] = useState<{ agent: Agent; at: MenuAt } | null>(null);
  const [tries, setTries] = useState(0);

  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    Promise.all([listAccounts(), api.listPartners()]).then(([t, p]) => { if (live) { setPartners(p); setPeople(t); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [version, tries]);

  const say = (text: string) => setNotice({ kind: "ok", text });
  /** Menu actions without a dialog: a problem shows as a message. */
  async function run(action: () => Promise<string>) {
    try { say(await action()); }
    catch (e) { setNotice({ kind: "error", text: e instanceof Error && e.message ? e.message : "Something went wrong. Try again." }); }
  }

  async function askLeave(kind: "off" | "remove", agent: Agent) {
    const isInvite = agent.status === "invited";
    const none = { all: 0, appeals: 0 };
    const lastAt = isLastOfPartner(people ?? [], agent) ? companyOf(agent) : null;
    setLeaving({ kind, agent, lastAt, open: isInvite ? none : null });
    if (isInvite) return;
    const open = await countOpenRequests(agent.id).catch(() => none);
    setLeaving((l) => (l?.agent.id === agent.id && l.kind === kind ? { ...l, open } : l));
  }

  async function confirmLeave() {
    if (!leaving) return;
    const { kind, agent } = leaving;
    const { moved, escalated, waiting } = await (kind === "off" ? accounts.turnOff(agent.id) : accounts.remove(agent.id));
    setLeaving(null);
    const note = [
      moved ? ` ${plural(moved, "request was", "requests were")} auto-assigned to others.` : "",
      escalated ? ` ${plural(escalated, "request was", "requests were")} escalated to Ecomdy.` : "",
      waiting ? ` ${plural(waiting, "appeal waits", "appeals wait")} for the partner.` : "",
    ].join("");
    say(kind === "off" ? `${agent.firstName}'s account is off.${note}` : `${agent.firstName}'s account is removed.${note}`);
  }

  function menuItems(a: Agent): MenuItem[] {
    const stop = whyNotLeave(a)?.note;
    const list: MenuItem[] = [];
    if (a.status === "invited") {
      list.push({ id: "resend", label: "Resend invite", onPick: () => run(async () => { await accounts.resendInvite(a.id); return `Invite sent again to ${a.email}. (Prototype: no email is really sent.)`; }) });
    } else if (a.status === "off") {
      list.push({ id: "on", label: "Turn on account", onPick: () => run(async () => { await accounts.turnOn(a.id); return `${a.firstName}'s account is on. They can sign in again.`; }) });
    } else {
      list.push({ id: "off", label: "Turn off account…", off: stop, onPick: () => askLeave("off", a) });
    }
    list.push({ id: "remove", label: "Remove…", off: stop, line: true, onPick: () => askLeave("remove", a) });
    return list;
  }

  const team = people ?? [];
  const companyOf = (a: Agent) => partners.find((p) => p.id === a.partnerId)?.name ?? "Partner";
  const inTab = (t: TabId) => team.filter((a) => t === "all" || a.team === t);
  const shown = inTab(tab);
  const leader: ID = leaderId();
  const leaderName = team.find((a) => a.id === leader)?.firstName ?? "the current one";

  return (
    <main className={s.page} {...entrance.attrs}>
      <header className={s.header}>
        <div className="enter-title">
          <h1>Accounts</h1>
          <p className={s.lead}>Only people on this list can sign in.</p>
        </div>
        <Button onClick={() => { setNotice(null); setCreating(true); }}>Create account</Button>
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
          <section className={`${s.card} enter`} style={enterAt(120)} aria-labelledby="team-title">
            <h2 id="team-title" className="sr-only">People</h2>
            <div ref={tabsRef} className={`${list.tabs} motion-tabs`} role="tablist" aria-label="Type of account">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" className={list.tab} aria-selected={tab === t.id} aria-controls="people-panel" onClick={() => setTab(t.id)}>
                  {t.label}<CountBadge n={inTab(t.id).length} className={list.count} />
                </button>
              ))}
            </div>
            <div id="people-panel" role="tabpanel" aria-label="People" className="admin-table-card">
              <table className={`admin-table ${s.table}`}>
                <caption className="sr-only">Accounts</caption>
                <colgroup><col style={{ width: "19%" }} /><col style={{ width: "24%" }} /><col style={{ width: "15%" }} /><col style={{ width: "8%" }} /><col style={{ width: "10%" }} /><col style={{ width: "11%" }} /><col style={{ width: "13%" }} /></colgroup>
                <thead>
                  <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Type</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Last sign-in</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
                </thead>
                <tbody>
                  {shown.map((a) => {
                    const status = STATUS[a.status ?? "active"];
                    const menuOpen = menu?.agent.id === a.id;
                    return (
                      <tr key={a.id}>
                        <td className={s.strong}>{a.firstName}{a.id === me.agentId && <span className={s.muted}> (you)</span>}{a.id === leader && <> <span className={s.tagLeader}>Team leader</span></>}</td>
                        <td><Cut className={s.email} tab>{a.email ?? "—"}</Cut></td>
                        <td>{a.team === "partner" ? <>Partner<span className={`${s.muted} ${s.company}`}>{companyOf(a)}</span></> : "Ecomdy staff"}</td>
                        <td>{a.team === "partner" ? <span className={s.muted}>—</span> : a.role === "admin" ? "Admin" : "Agent"}</td>
                        <td><span className={status.tag}>{status.label}</span></td>
                        <td>{a.lastSignInAt ? <time dateTime={a.lastSignInAt} title={fullDateText(a.lastSignInAt)}>{dayText(a.lastSignInAt)}</time> : <span className={s.muted}>Never</span>}</td>
                        <td className={s.actionCell}>
                          <span className={s.rowActions}>
                            <Button variant="secondary" className={s.small} onClick={() => setEditing(a)} aria-label={`Edit ${a.firstName}`}>Edit</Button>
                            <button type="button" className={s.more} aria-label={`More actions for ${a.firstName}`} aria-haspopup="menu" aria-expanded={menuOpen}
                              onClick={(e) => setMenu(menuOpen ? null : { agent: a, at: underRight(e.currentTarget) })}>{icons.more}</button>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <History />
          <WhoCanDoWhat />

          {menu && <Menu at={menu.at} label={menu.agent.firstName} items={menuItems(menu.agent)} onClose={() => setMenu(null)} />}
          <CreateAccountModal open={creating} partners={partners} onClose={() => setCreating(false)}
            onCreate={async (v) => {
              const a = await accounts.create(v);
              setCreating(false);
              say(`Account created for ${a.firstName}. They show as Invited until they sign in.`);
            }} />
          <EditAccountModal agent={editing} company={editing?.team === "partner" ? companyOf(editing) : null} isMe={editing?.id === me.agentId} isLeader={editing?.id === leader} leaderName={leaderName}
            onClose={() => setEditing(null)}
            onSave={async (v) => {
              const a = await accounts.edit(editing!.id, v);
              setEditing(null);
              say(`${a.firstName}'s account is updated.`);
            }} />
          <LeaveModal ask={leaving} onClose={() => setLeaving(null)} onConfirm={confirmLeave} />
        </>
      )}
    </main>
  );
}

/** Who did what and when, newest first. */
function History() {
  const [all, setAll] = useState(false);
  const events = accountHistory();
  return (
    <section className={`${s.card} enter`} style={enterAt(140)} aria-labelledby="history-title">
      <div className={s.cardHead}>
        <h2 id="history-title">Account history</h2>
        {events.length > HISTORY_SHORT && (
          <Button variant="secondary" className={s.small} aria-expanded={all} aria-controls="account-history" onClick={() => setAll((v) => !v)}>{all ? "Show less" : "Show all"}</Button>
        )}
      </div>
      <ol id="account-history" className={s.history}>
        {(all ? events : events.slice(0, HISTORY_SHORT)).map((e) => (
          <li key={e.id}>{e.text} <span className={s.muted}>· <time dateTime={e.at}>{dueDateText(e.at)}</time></span></li>
        ))}
      </ol>
    </section>
  );
}

/** Closed until someone asks for it. */
function WhoCanDoWhat() {
  const [open, setOpen] = useState(false);
  return (
    <section className={`${s.card} enter`} style={enterAt(160)} aria-labelledby="who-title">
      <div className={s.cardHead}>
        <div>
          <h2 id="who-title">Who can do what</h2>
          <p className={s.cardNote}>Team leader is an extra job, not a role. One Ecomdy person has it at a time. Partners only work on their own company's requests.</p>
        </div>
        <Button variant="secondary" className={s.small} aria-expanded={open} aria-controls="who-table" aria-label={`${open ? "Hide" : "Show"} who can do what`} onClick={() => setOpen((v) => !v)}>{open ? "Hide" : "Show"}</Button>
      </div>
      <div id="who-table" className="admin-table-card" hidden={!open}>
        <table className={`admin-table ${s.table} ${s.canTable}`}>
          <caption className="sr-only">What each role can do</caption>
          <colgroup><col style={{ width: "40%" }} /><col style={{ width: "15%" }} /><col style={{ width: "15%" }} /><col style={{ width: "15%" }} /><col style={{ width: "15%" }} /></colgroup>
          <thead><tr><th scope="col">Action</th><th scope="col">Partner</th><th scope="col">Agent</th><th scope="col">Team leader</th><th scope="col">Admin</th></tr></thead>
          <tbody>
            {CAN.map(([what, ...who]) => (
              <tr key={what}><td className={s.strong}>{what}</td>{who.map((ok, i) => <td key={i}>{ok ? <span className={s.yes}>✓ Yes</span> : <span className={s.muted}>No</span>}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** One item's entrance delay (lib/motion useEntrance, theme.css .enter). */
const enterAt = (ms: number) => ({ "--enter-delay": `${ms}ms` }) as CSSProperties;
