import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "@shared/components";
import type { Agent, Partner } from "@shared/types";
import { CreateAccountModal, EditAccountModal, LeaveModal, type Leaving } from "../components/AccountModals";
import { CountBadge } from "../components/CountBadge";
import { Cut } from "../components/Cut";
import { PersonAvatar } from "../components/PersonAvatar";
import { icons } from "../components/icons";
import { Menu, type MenuAt, type MenuItem } from "../components/Menu";
import { underRight } from "../components/RequestActions";
import { useToast } from "../components/Toasts";
import { accountHistory, type AccountEvent, accounts, countOpenRequests, isLastOfPartner, listAccounts, whyNotLeave } from "../lib/accounts";
import { api } from "../lib/adminApi";
import { isPartner, me } from "../lib/me";
import { prefersReducedMotion, useEntrance, useTabIndicator } from "../lib/motion";
import { leaderId } from "../lib/owners";
import { useSession } from "../lib/session";
import { isActiveMember } from "../lib/settings";
import { useRequestsVersion } from "../lib/store";
import { dayText, dueDateText, fullDateText } from "../lib/time";
import list from "./Inbox.module.css";
import s from "./Settings.module.css";
import a from "./Accounts.module.css";

/** What each can do. "own" = only in their own company. */
type Can = boolean | "own";
const WHO = ["Partner", "Partner team leader", "Agent", "Team leader", "Admin"];
const CAN: [string, Can, Can, Can, Can, Can][] = [
  ["Reply and solve requests", "own", "own", true, true, true],
  ["Escalate to Ecomdy", "own", "own", false, false, false],
  ["Reassign a request (with a reason)", false, "own", false, true, false],
  ["Create, turn off and remove accounts", false, "own", false, false, true],
  ["Edit names", false, "own", false, false, true],
  ["Change roles", false, false, false, false, true],
  ["Choose team leaders", false, false, false, false, true],
  ["Add a partner company", false, false, false, false, true],
  ["Change settings", false, false, false, false, true],
];

type TabId = "all" | "ecomdy" | "partner";
const TABS: { id: TabId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ecomdy", label: "Ecomdy staff" },
  { id: "partner", label: "Partners" },
];

const plural = (n: number, one: string, many: string) => `${n} open ${n === 1 ? one : many}`;

const STATUS = {
  active: { label: "Active", tag: a.tagActive },
  invited: { label: "Invited", tag: a.tagInvited },
  off: { label: "Off", tag: a.tagOff },
};

/** The most the page moves for a message (px): about five rows. */
const NUDGE_MAX = 300;

/** One company's block in the table. */
interface Group { /** null = Ecomdy. */ partner: Partner | null; name: string; /** The ones that match the tab and search. */ people: Agent[]; total: number }

/** The history shows this many until "Show all". */
const HISTORY_SHORT = 3;

/**
 * Accounts: who can sign in. An Ecomdy Admin sees everyone, grouped by company (Ecomdy first), with a company's missing team
 * leader in its header. A partner's team leader gets the same page for their own company only: no groups or tabs, and Edit
 * only changes the name.
 * The rules live in lib/accounts: this page only shows what it can and says why something can't be done.
 */
export function Accounts() {
  const session = useSession();
  if (!session?.partnerId && session?.role !== "admin") {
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
  const session = useSession();
  const [people, setPeople] = useState<Agent[] | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [tab, setTab] = useState<TabId>("all");
  const [query, setQuery] = useState("");
  const [whoOpen, setWhoOpen] = useState(false);
  const tabsRef = useTabIndicator(tab, people, query);
  const [events, setEvents] = useState<AccountEvent[]>([]);
  const [failed, setFailed] = useState(false);
  const entrance = useEntrance(people !== null || failed);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  useToast(notice, (n) => ({ kind: n.kind, content: n.text }));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const [menu, setMenu] = useState<{ agent: Agent; at: MenuAt } | null>(null);
  const [leaderMenu, setLeaderMenu] = useState<{ partner: Partner; at: MenuAt } | null>(null);
  const [tries, setTries] = useState(0);

  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    Promise.all([listAccounts(), api.listPartners(), accountHistory()]).then(([t, p, h]) => { if (live) { setPartners(p); setEvents(h); setPeople(t); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [version, tries]);

  // A message at the bottom right must not sit on the last rows' status or buttons: the page moves up just enough.
  // Never more than a few rows, so the person you just changed doesn't leave the screen.
  useEffect(() => {
    if (!notice) return;
    const frame = requestAnimationFrame(() => {
      const toast = document.querySelector("[data-toast-stack]")?.firstElementChild?.getBoundingClientRect();
      const panel = document.getElementById("people-panel")?.getBoundingClientRect();
      const over = toast && panel ? panel.bottom - toast.top + 12 : 0;
      if (over > 0 && over <= NUDGE_MAX) window.scrollBy({ top: over, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, [notice, people]);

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
    const leads = agent.partnerId && leaderId(agent.partnerId) === agent.id ? companyOf(agent) : null;
    setLeaving({ kind, agent, lastAt, leads, open: isInvite ? none : null });
    if (isInvite) return;
    const open = await countOpenRequests(agent.id).catch(() => none);
    setLeaving((l) => (l?.agent.id === agent.id && l.kind === kind ? { ...l, open } : l));
  }

  async function confirmLeave() {
    if (!leaving) return;
    const { kind, agent, leads } = leaving;
    const { moved, escalated: { requests, appeals } } = await (kind === "off" ? accounts.turnOff(agent.id) : accounts.remove(agent.id));
    setLeaving(null);
    const note = [
      moved ? ` ${plural(moved, "request was", "requests were")} auto-assigned to others.` : "",
      requests ? ` ${plural(requests, "request", "requests")} went to Ecomdy.` : "",
      appeals ? ` ${plural(appeals, "appeal", "appeals")} went to Ecomdy.` : "",
      leads ? ` ${leads} needs a new team leader.` : "",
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
  const words = query.trim().toLowerCase();
  const matches = (x: Agent) => !words || [x.firstName, x.email ?? "", x.team === "partner" ? companyOf(x) : "Ecomdy"].some((v) => v.toLowerCase().includes(words));
  const inTab = (t: TabId) => team.filter((x) => (t === "all" || x.team === t) && matches(x));
  const shown = inTab(tab);
  /** A partner's team leader: their own company. null = an Ecomdy Admin. */
  const own = isPartner() ? partners.find((p) => p.id === session?.partnerId) ?? null : null;
  const isLeader = (a: Agent) => leaderId(a.partnerId) === a.id;
  const leaderOf = (a: Agent) => team.find((x) => x.id === leaderId(a.partnerId))?.firstName ?? null;
  /** Ecomdy first, then each partner. A search leaves out companies without a match. */
  const groups: Group[] = isPartner() ? [] : [
    ...(tab !== "partner" ? [{ partner: null, name: "Ecomdy" }] : []),
    ...(tab !== "ecomdy" ? partners.map((p) => ({ partner: p, name: p.name })) : []),
  ].map((g) => {
    const inGroup = (x: Agent) => x.partnerId === (g.partner?.id ?? null);
    return { ...g, people: shown.filter(inGroup), total: team.filter(inGroup).length };
  }).filter((g) => g.people.length > 0 || !words);

  function pickLeader(p: Partner, button: HTMLElement) {
    setLeaderMenu({ partner: p, at: underRight(button) });
  }

  /** In a company's header, while its team leader was turned off or removed. */
  function noLeader(p: Partner) {
    const canLead = team.some((x) => x.partnerId === p.id && isActiveMember(x));
    return (
      <span className={a.noLeader} role="note">
        <span><strong>{p.name} has no team leader.</strong> {canLead ? "Nobody there can reassign requests or manage accounts until you pick one." : "Nobody there is active. Turn on an account, or create one and have them sign in first."}</span>
        {canLead && <Button variant="secondary" className={s.small} aria-haspopup="menu" onClick={(e) => pickLeader(p, e.currentTarget)}>Pick team leader</Button>}
      </span>
    );
  }

  function personRow(x: Agent) {
    const status = STATUS[x.status ?? "active"];
    const off = x.status === "off";
    const menuOpen = menu?.agent.id === x.id;
    return (
      <tr key={x.id} className={`admin-table-hover ${a.row} ${off ? a.offRow : ""}`}>
        <td className={a.personCell}>
          <span className={a.person}>
            <PersonAvatar id={x.id} name={x.firstName} off={off} />
            <span className={a.who}>
              <Cut className={a.name} tab>{x.firstName}{x.id === me.agentId && <span className={a.you}> (you)</span>}</Cut>
              <Cut className={a.email} tab>{x.email ?? "—"}</Cut>
            </span>
          </span>
        </td>
        <td className={a.roleCell}><span className={a.role}>{x.team === "partner" ? "Partner staff" : x.role === "admin" ? "Admin" : "Agent"}{isLeader(x) && <span className={a.tagLeader}>Team leader</span>}</span></td>
        <td className={a.statusCell}><span className={status.tag}>{status.label}</span></td>
        <td className={a.lastCell}><span className={a.lastLabel}>Last sign-in: </span>{x.lastSignInAt ? <time dateTime={x.lastSignInAt} title={fullDateText(x.lastSignInAt)}>{dayText(x.lastSignInAt)}</time> : <span className={a.muted}>Never</span>}</td>
        <td className={a.actionCell}>
          <span className={a.actions}>
            <Button variant="secondary" className={`${s.small} ${a.edit}`} onClick={() => setEditing(x)} aria-label={`Edit ${x.firstName}`}>Edit</Button>
            <button type="button" className={a.more} aria-label={`More actions for ${x.firstName}`} aria-haspopup="menu" aria-expanded={menuOpen}
              onClick={(e) => setMenu(menuOpen ? null : { agent: x, at: underRight(e.currentTarget) })}>{icons.more}</button>
          </span>
        </td>
      </tr>
    );
  }

  return (
    <main className={`${s.page} ${a.page}`} data-toasts="bottom" {...entrance.attrs}>
      <header className={s.header}>
        <div className="enter-title">
          <h1>Accounts</h1>
          <p className={a.lead}>
            <span>{isPartner() ? `Your team${own ? ` at ${own.name}` : ""}. Only people on this list can sign in.` : "Only people on this list can sign in."}</span>
            {people && <Button variant="link" className={a.whoLink} aria-expanded={whoOpen} aria-controls="who-card" onClick={() => setWhoOpen((v) => !v)}>{whoOpen ? "Hide who can do what" : "Who can do what"}</Button>}
          </p>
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
          {whoOpen && <WhoCanDoWhat />}
          <section className={`${s.card} ${a.peopleCard} enter`} style={enterAt(120)} aria-labelledby="team-title">
            <h2 id="team-title" className="sr-only">People</h2>
            <div className={a.bar}>
              {!isPartner() && <div ref={tabsRef} className={`${list.tabs} ${a.tabs} motion-tabs`} role="tablist" aria-label="Type of account">
                {TABS.map((t) => (
                  <button key={t.id} type="button" role="tab" className={list.tab} aria-selected={tab === t.id} aria-controls="people-panel" onClick={() => setTab(t.id)}>
                    {t.label}<CountBadge n={inTab(t.id).length} className={list.count} />
                  </button>
                ))}
              </div>}
              <div className={a.search}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
                </svg>
                <input type="search" value={query} aria-label="Search accounts" placeholder={isPartner() ? "Search name or email" : "Search name, email, company"} onChange={(e) => setQuery(e.target.value)} />
              </div>
            </div>
            <div id="people-panel" role={isPartner() ? undefined : "tabpanel"} aria-label="People" className={`admin-table-card ${a.people}`}>
              {shown.length === 0 && words ? (
                <p className={a.empty} role="status">No accounts match “{query.trim()}”. <Button variant="link" className={a.whoLink} onClick={() => setQuery("")}>Clear search</Button></p>
              ) : (
              <table className={`admin-table ${a.table}`}>
                <caption className="sr-only">Accounts{isPartner() ? "" : ", grouped by company"}</caption>
                <colgroup><col style={{ width: "36%" }} /><col style={{ width: "24%" }} /><col style={{ width: "12%" }} /><col style={{ width: "13%" }} /><col style={{ width: "15%" }} /></colgroup>
                <thead>
                  <tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Last sign-in</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
                </thead>
                {isPartner() ? <tbody>{shown.map(personRow)}</tbody> : groups.map((g) => (
                  <tbody key={g.partner?.id ?? "ecomdy"}>
                    <tr className={a.groupRow}>
                      <th scope="rowgroup" colSpan={5} className={a.group}>
                        <span className={a.groupLine}>
                          <span className={a.tile} aria-hidden="true">{g.name.charAt(0).toUpperCase()}</span>
                          <span className={a.groupName}>{g.name}</span>
                          <span className={a.groupCount}>{words && g.people.length < g.total ? `${g.people.length} of ` : ""}{g.total} {g.total === 1 ? "person" : "people"}</span>
                          {g.partner && !leaderId(g.partner.id) && noLeader(g.partner)}
                        </span>
                      </th>
                    </tr>
                    {g.people.map(personRow)}
                  </tbody>
                ))}
              </table>
              )}
            </div>
          </section>

          <History events={events} />

          {menu && <Menu at={menu.at} label={menu.agent.firstName} items={menuItems(menu.agent)} onClose={() => setMenu(null)} />}
          {leaderMenu && <Menu at={leaderMenu.at} label={`Team leader of ${leaderMenu.partner.name}`} onClose={() => setLeaderMenu(null)}
            items={team.filter((a) => a.partnerId === leaderMenu.partner.id && isActiveMember(a)).map((a) => ({
              id: a.id, label: a.firstName, onPick: () => run(async () => { await accounts.edit(a.id, { firstName: a.firstName, leader: true }); return `${a.firstName} is the team leader of ${leaderMenu.partner.name} now.`; }),
            }))} />}
          <CreateAccountModal open={creating} partners={partners} own={own} onClose={() => setCreating(false)}
            onCreate={async (v) => {
              const a = await accounts.create(v);
              setCreating(false);
              say(`Account created for ${a.firstName}. They show as Invited until they sign in.`);
            }} />
          <EditAccountModal nameOnly={isPartner()} agent={editing} company={editing?.team === "partner" ? companyOf(editing) : null} isMe={editing?.id === me.agentId} isLeader={editing !== null && isLeader(editing)} leaderName={editing && leaderOf(editing)}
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
function History({ events }: { events: AccountEvent[] }) {
  const [all, setAll] = useState(false);
  return (
    <section className={`${s.card} enter`} style={enterAt(140)} aria-labelledby="history-title">
      <div className={s.cardHead}>
        <h2 id="history-title">Account history</h2>
        {events.length > HISTORY_SHORT && (
          <Button variant="secondary" className={s.small} aria-expanded={all} aria-controls="account-history" onClick={() => setAll((v) => !v)}>{all ? "Show less" : "Show all"}</Button>
        )}
      </div>
      <ol id="account-history" className={a.history}>
        {(all ? events : events.slice(0, HISTORY_SHORT)).map((e) => (
          <li key={e.id}>
            <PersonAvatar id={e.by.id} name={e.by.name} small />
            <span>{e.text} <span className={s.muted}>· <time dateTime={e.at}>{dueDateText(e.at)}</time></span></span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Closed until someone asks for it, with the link under the page title. */
function WhoCanDoWhat() {
  // A partner's team leader only sees the partner columns, and the rows someone there can do.
  const cols = isPartner() ? [0, 1] : WHO.map((_, i) => i);
  const rows = CAN.filter(([, ...who]) => cols.some((i) => who[i]));
  return (
    <section id="who-card" className={`${s.card} motion-new`} aria-labelledby="who-title">
        <div>
          <h2 id="who-title">Who can do what</h2>
          <p className={s.cardNote}>{isPartner() ? "One person is the team leader. Only Ecomdy can change who it is." : "Team leader is an extra job, not a role. Ecomdy has one, and so does each partner company. Partners only work in their own company."}</p>
        </div>
      <div className="admin-table-card"><div className="admin-table-scroll" tabIndex={0} role="group" aria-label="Who can do what, scrollable">
        <table className={`admin-table ${a.canTable} ${isPartner() ? a.canTableOwn : ""}`}>
          <caption className="sr-only">What each role can do</caption>
          <colgroup><col />{cols.map((i) => <col key={i} />)}</colgroup>
          <thead><tr><th scope="col">Action</th>{cols.map((i) => <th key={i} scope="col">{WHO[i]}</th>)}</tr></thead>
          <tbody>
            {rows.map(([what, ...who]) => (
              <tr key={what}><td className={s.strong}>{what}</td>{cols.map((i) => <td key={i}>{who[i] ? <span className={a.yes}>✓ {who[i] === "own" ? "Own company" : "Yes"}</span> : <span className={s.muted}>No</span>}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div></div>
    </section>
  );
}

/** One item's entrance delay (lib/motion useEntrance, theme.css .enter). */
const enterAt = (ms: number) => ({ "--enter-delay": `${ms}ms` }) as CSSProperties;
