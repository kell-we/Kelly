import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@shared/components";
import type { Agent, Partner } from "@shared/types";
import { CreateAccountModal, EditAccountModal, LeaveModal, type Leaving } from "../components/AccountModals";
import { CountBadge } from "../components/CountBadge";
import { Cut } from "../components/Cut";
import { PersonAvatar } from "../components/PersonAvatar";
import { icons } from "../components/icons";
import { SidePanel } from "../components/SidePanel";
import { Menu, type MenuAt, type MenuItem } from "../components/Menu";
import { underRight } from "../components/RequestActions";
import { inControl } from "../components/ListTools";
import { closeToast, showToast } from "../components/Toasts";
import { accountHistory, type AccountEvent, accounts, countOpenRequests, isLastOfPartner, listAccounts, whyNotLeave } from "../lib/accounts";
import { api } from "../lib/adminApi";
import { INBOX_PATH, isPartner, me } from "../lib/me";
import { useEntrance, useTabIndicator } from "../lib/motion";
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
  ["Choose team leaders", false, "own", false, false, true],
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

/** Messages here often say what to do next, so they stay longer than the usual 4 seconds. */
const MESSAGE_MS = 9000;

/** One company's block in the table. */
interface Group { /** null = Ecomdy. */ partner: Partner | null; name: string; /** The ones that match the tab and search. */ people: Agent[]; total: number }

/** The history shows this many until "Show all". */
const HISTORY_SHORT = 3;

/**
 * Accounts: who can sign in. An Ecomdy Admin sees everyone, grouped by company (Ecomdy first), with a company's missing team
 * leader in its header. A partner's team leader gets the same page for their own company only: no groups or tabs, and Edit
 * changes the name or hands on their own job (then they leave this page). Clicking a row opens Edit; "⋯" has the rest, and only what works for that person.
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
  const navigate = useNavigate();
  const [people, setPeople] = useState<Agent[] | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [tab, setTab] = useState<TabId>("all");
  const [query, setQuery] = useState("");
  const [rolesOpen, setRolesOpen] = useState(false);
  const tabsRef = useTabIndicator(tab, people, query);
  const [events, setEvents] = useState<AccountEvent[]>([]);
  const [failed, setFailed] = useState(false);
  const entrance = useEntrance(people !== null || failed);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const [menu, setMenu] = useState<{ agent: Agent; at: MenuAt } | null>(null);
  const [leaderMenu, setLeaderMenu] = useState<{ partner: Partner; at: MenuAt } | null>(null);
  const closedMenu = useRef(false);
  const [tries, setTries] = useState(0);

  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    Promise.all([listAccounts(), api.listPartners(), accountHistory()]).then(([t, p, h]) => { if (live) { setPartners(p); setEvents(h); setPeople(t); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [version, tries]);

  // One message at a time: a new one replaces the last, so the space at the bottom of the page always clears it.
  const message = useRef(0);
  function show(kind: "ok" | "error", text: string) {
    closeToast(message.current);
    message.current = showToast({ kind, content: text, ms: MESSAGE_MS });
  }
  const say = (text: string) => show("ok", text);
  /** Menu actions without a dialog: a problem shows as a message. */
  async function run(action: () => Promise<string>) {
    try { say(await action()); }
    catch (e) { show("error", e instanceof Error && e.message ? e.message : "Something went wrong. Try again."); }
  }

  async function askLeave(kind: "off" | "remove", agent: Agent) {
    const isInvite = agent.status === "invited";
    const none = { all: 0, appeals: 0 };
    const lastAt = isLastOfPartner(people ?? [], agent) ? companyOf(agent) : null;
    const leads = agent.partnerId && leaderId(agent.partnerId) === agent.id ? companyOf(agent) : null;
    setLeaving({ kind, agent, lastAt, leads, company: companyOf(agent), open: isInvite ? none : null });
    if (isInvite) return;
    const open = await countOpenRequests(agent.id).catch(() => none);
    setLeaving((l) => (l?.agent.id === agent.id && l.kind === kind ? { ...l, open } : l));
  }

  async function confirmLeave() {
    if (!leaving) return;
    const { kind, agent, leads, lastAt, company, open } = leaving;
    const { moved, escalated: { requests, appeals } } = await (kind === "off" ? accounts.turnOff(agent.id) : accounts.remove(agent.id));
    setLeaving(null);
    const toEcomdy = [requests && plural(requests, "request", "requests"), appeals && plural(appeals, "appeal", "appeals")].filter(Boolean).join(" and ");
    say([
      `${agent.firstName}'s account is ${kind === "off" ? "off" : "removed"}.`,
      moved ? `${plural(moved, "request", "requests")} went to other people at ${company}.`
        : toEcomdy ? `${toEcomdy} went to Ecomdy.`
        : agent.status !== "invited" && open?.all === 0 && "No requests had to move.",
      lastAt ? `Next: turn on or create an account at ${lastAt}. Nobody there is active now.`
        : leads && `Next: pick a new team leader for ${leads}.`,
    ].filter(Boolean).join(" "));
  }

  async function turnOn(x: Agent) {
    await accounts.turnOn(x.id);
    const needsLeader = !isPartner() && x.partnerId && !leaderId(x.partnerId);
    return `${x.firstName}'s account is on. They can sign in and get new requests again.${needsLeader ? ` Next: pick a team leader for ${companyOf(x)}.` : ""}`;
  }

  /** Only what works for this person. Empty for yourself and for Ecomdy's Team leader: Edit says why. */
  function menuItems(a: Agent): MenuItem[] {
    if (whyNotLeave(a)) return [];
    const list: MenuItem[] = [];
    if (a.status === "invited") {
      list.push({ id: "resend", label: "Resend invite", icon: icons.mail, onPick: () => run(async () => { await accounts.resendInvite(a.id); return `Invite sent again to ${a.email}. (Prototype: no email is really sent.)`; }) });
    } else if (a.status === "off") {
      list.push({ id: "on", label: "Turn on account", icon: icons.turnOn, onPick: () => run(() => turnOn(a)) });
    } else {
      list.push({ id: "off", label: "Turn off account", icon: icons.turnOff, onPick: () => askLeave("off", a) });
    }
    list.push({ id: "remove", label: "Remove account", icon: icons.remove, line: true, danger: true, onPick: () => askLeave("remove", a) });
    return list;
  }

  const team = people ?? [];
  const companyOf = (a: Agent) => (a.team === "ecomdy" ? "Ecomdy" : partners.find((p) => p.id === a.partnerId)?.name ?? "their company");
  const words = query.trim().toLowerCase();
  const matches = (x: Agent) => !words || [x.firstName, x.email ?? "", companyOf(x)].some((v) => v.toLowerCase().includes(words));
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
    // The whole row opens Edit, also with Enter or Space. Its buttons do their own thing, and selecting an email isn't a click.
    const onClick = (e: MouseEvent) => { if (!closedMenu.current && !inControl(e) && !window.getSelection()?.toString()) setEditing(x); };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      setEditing(x);
    };
    return (
      <tr key={x.id} className={`admin-table-row ${a.row} ${off ? a.offRow : ""}`} tabIndex={0}
        // A click outside an open menu only closes the menu.
        onPointerDown={() => { closedMenu.current = menu !== null || leaderMenu !== null; }} onClick={onClick} onKeyDown={onKeyDown}>
        <td className={a.personCell}>
          <span className={a.person}>
            <PersonAvatar id={x.id} name={x.firstName} off={off} />
            <span className={a.who}>
              <Cut className={a.name} tab>{x.firstName}{x.id === me.agentId && <span className={a.you}> (you)</span>}</Cut>
              <Cut className={a.email} tab>{x.email ?? "—"}</Cut>
            </span>
          </span>
        </td>
        <td className={a.roleCell}><span className={a.role}>{x.team === "partner" ? (isPartner() ? "Staff" : "Partner staff") : x.role === "admin" ? "Admin" : "Agent"}{isLeader(x) && <span className={a.tagLeader}>Team leader</span>}</span></td>
        <td className={a.statusCell}><span className={status.tag}>{status.label}</span></td>
        <td className={a.lastCell}><span className={a.lastLabel}>Last sign-in: </span>{x.lastSignInAt ? <time dateTime={x.lastSignInAt} title={fullDateText(x.lastSignInAt)}>{dayText(x.lastSignInAt)}</time> : <span className={a.muted}>Never</span>}</td>
        <td className={a.actionCell}>
          <span className={a.actions}>
            <button type="button" className={a.edit} onClick={() => setEditing(x)} aria-label={`Edit ${x.firstName}`}>{icons.edit}Edit</button>
            {whyNotLeave(x) ? <span className={a.noMore} /> : <button type="button" className={a.more} aria-label={`More actions for ${x.firstName}`} aria-haspopup="menu" aria-expanded={menuOpen} data-hint={menuOpen ? undefined : "More actions"}
              onClick={(e) => setMenu(menuOpen ? null : { agent: x, at: underRight(e.currentTarget) })}>{icons.more}</button>}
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
            {isPartner() ? `Your team${own ? ` at ${own.name}` : ""}. Only people on this list can sign in.` : "Only people on this list can sign in."}
          </p>
        </div>
        <div className={a.headButtons}>
          <Button variant="secondary" aria-haspopup="dialog" onClick={() => setRolesOpen(true)}>{icons.shield}Roles and permissions</Button>
          <Button onClick={() => setCreating(true)}>Create account</Button>
        </div>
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
                <p className={a.empty} role="status">No accounts match “{query.trim()}”. <Button variant="link" className={a.clear} onClick={() => setQuery("")}>Clear search</Button></p>
              ) : (
              <table className={`admin-table ${a.table}`}>
                <caption className="sr-only">Accounts{isPartner() ? "" : ", grouped by company"}</caption>
                <colgroup><col style={{ width: "34%" }} /><col style={{ width: "23%" }} /><col style={{ width: "12%" }} /><col style={{ width: "13%" }} /><col style={{ width: "18%" }} /></colgroup>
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
              id: a.id, label: a.firstName, onPick: () => run(async () => { await accounts.edit(a.id, { firstName: a.firstName, leader: true }); return `${a.firstName} is now the team leader of ${leaderMenu.partner.name}.`; }),
            }))} />}
          <CreateAccountModal open={creating} partners={partners} own={own} onClose={() => setCreating(false)}
            onCreate={async (v) => {
              const a = await accounts.create(v);
              setCreating(false);
              // Show the new person, whatever was searched or picked before.
              setTab("all");
              setQuery("");
              say(`Account created. Invite sent to ${a.email}. ${a.firstName} shows as Invited until they sign in. (Prototype: no email is really sent.)`);
            }} />
          <EditAccountModal ownCompany={isPartner()} agent={editing} company={editing?.team === "partner" ? companyOf(editing) : null} isMe={editing?.id === me.agentId} isLeader={editing !== null && isLeader(editing)} leaderName={editing && leaderOf(editing)}
            onClose={() => setEditing(null)}
            onSave={async (v) => {
              const before = editing!;
              const wasLeader = isLeader(before);
              const a = await accounts.edit(before.id, v);
              setEditing(null);
              if (isPartner() && v.leader && !wasLeader) {
                // Not their page any more.
                navigate(INBOX_PATH, { replace: true });
                say(`${a.firstName} is the team leader now. You no longer manage accounts or reassign requests.`);
                return;
              }
              say([
                a.firstName !== before.firstName && `${before.firstName}'s name is now ${a.firstName}.`,
                a.role !== before.role && `${a.firstName} is now an ${a.role === "admin" ? "Admin" : "Agent"}.`,
                v.leader && !wasLeader && `${a.firstName} is now the team leader of ${companyOf(a)}.`,
              ].filter(Boolean).join(" ") || "Saved. Nothing was changed.");
            }} />
          <RolesPanel open={rolesOpen} onClose={() => setRolesOpen(false)} />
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

/** "Roles and permissions": opened with the button next to Create account. */
function RolesPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  // A partner's team leader only sees the partner columns, and the rows someone there can do.
  const cols = isPartner() ? [0, 1] : WHO.map((_, i) => i);
  const rows = CAN.filter(([, ...who]) => cols.some((i) => who[i]));
  return (
    <SidePanel open={open} wide={!isPartner()} title="Roles and permissions" lead="What each role can see and do." onClose={onClose}>
      <div className="admin-table-card"><div className="admin-table-scroll" tabIndex={0} role="group" aria-label="Roles and permissions, scrollable">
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
      <p className={s.cardNote}>{isPartner() ? "One person is the team leader. They can give the job to another active person here. Ecomdy can change it too." : "Team leader is an extra job, not a role. Ecomdy has one, and so does each partner company. A partner's team leader can give the job to someone else there. Partners only work in their own company."}</p>
    </SidePanel>
  );
}

/** One item's entrance delay (lib/motion useEntrance, theme.css .enter). */
const enterAt = (ms: number) => ({ "--enter-delay": `${ms}ms` }) as CSSProperties;
