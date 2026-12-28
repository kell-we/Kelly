import { useCallback, useEffect, useId, useState, type CSSProperties } from "react";
import { Button } from "@shared/components";
import { WorkButton } from "../components/WorkButton";
import { api } from "@shared/api";
import type { Agent } from "@shared/types";
import { LockIcon } from "../components/ListCells";
import { InviteModal } from "../components/InviteModal";
import { RemoveTeammateModal } from "../components/RemoveTeammateModal";
import { me } from "../lib/me";
import {
  addInvite, getRules, lateLimitText, pingLabelsFor, saveRules, setUnsaved, teamWithLocal, type PingKey, type Rules,
} from "../lib/settings";
import { DEFAULT_URGENCY_HOURS, replyHoursOf, scopeOfViewer, setReplyHours, urgencyLabel, urgencyOrder, type Urgency } from "../lib/urgencyRules";
import { useSession } from "../lib/session";
import { openRequestsOf, settingsSaved, team as teamActions, useRequestsVersion } from "../lib/store";
import { leaderOf, sideOfViewer } from "../lib/owners";
import { useEntrance } from "../lib/motion";
import { useToast } from "../components/Toasts";
import s from "./Settings.module.css";

/**
 * A6 · Settings. Each partner runs its own team, so the rules are theirs.
 * Cards on one page. Reply time per urgency, pings and escalation rules are saved together: when something
 * changed, a bar sticks to the bottom of the screen with Discard and the one primary button, "Save changes".
 * Team changes (invite, remove) happen straight away in their own modals.
 *
 * Reply time per urgency (Sơn: urgency, not time): Urgent / Normal / Low hours. Every reply due, the Urgency rules
 * board and auto-escalation use them (lib/urgencyRules). Each side has its own.
 *
 * Ecomdy Settings (/admin/ecomdy/settings): the same page with Ecomdy's team, reply times and its own pings.
 * Three cards: no Escalation rules (Ecomdy can't escalate to itself). Agents on both sides get the admins-only note.
 */

interface Loaded {
  team: Agent[];
}
type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Loaded };

type Hours = Record<Urgency, string>;

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

async function load(): Promise<State> {
  try {
    const team = await api.listTeam(me);
    return { kind: "ready", data: { team } };
  } catch (e) {
    return { kind: "error", message: errorText(e) };
  }
}

/** This side's saved reply time per urgency, as text for the boxes. */
const savedUrgencyHours = (): Hours => {
  const h = replyHoursOf(scopeOfViewer(me));
  return { urgent: String(h.urgent), normal: String(h.normal), low: String(h.low) };
};

/** A whole number of working hours, 1 to 80 (two working weeks). */
const validHours = (v: string) => /^\d+$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 80;

const sameRules = (a: Rules, b: Rules) => JSON.stringify(a) === JSON.stringify(b);

/** Agents don't change Settings: they get a short note instead (the sidebar hides the link too). */
export function Settings() {
  const session = useSession();
  if (session && session.role !== "admin") return <AdminsOnly />;
  return <SettingsForm />;
}

function AdminsOnly() {
  const [admins, setAdmins] = useState<string[] | null>(null);
  useEffect(() => {
    let live = true;
    api.listTeam(me)
      .then((team) => { if (live) setAdmins(team.filter((a) => a.role === "admin" && a.status !== "invited").map((a) => a.firstName)); })
      .catch(() => { if (live) setAdmins([]); });
    return () => { live = false; };
  }, []);
  const who = admins && admins.length > 0 ? admins.join(" or ") : "your team admin";
  const entrance = useEntrance(true);
  return (
    <main className={s.page} {...entrance.attrs}>
      <h1 className="enter-title">Settings</h1>
      <div className={`${s.card} enter`} style={enterAt(120)} role="note">
        <p className={s.strong}>Only admins can change settings.</p>
        <p className={s.cardNote}>{admins === null ? "\u00a0" : `Ask ${who} if ${me.side === "partner" ? "a reply time, ping or escalation rule" : "a reply time or ping"} should change.`}</p>
      </div>
    </main>
  );
}

function SettingsForm() {
  // Each side keeps its own rules: Ecomdy's pings never change a partner's.
  const side = me.side;
  const isEcomdy = side === "ecomdy";
  const [state, setState] = useState<State>({ kind: "loading" });
  // Entrance on first load (lib/motion): title, then the cards one by one.
  const entrance = useEntrance(state.kind !== "loading");
  const [hours, setHours] = useState<Hours | null>(null);
  const [rules, setRules] = useState<Rules>(() => getRules(side));
  const [lateHours, setLateHours] = useState(String(getRules(side).autoEscalateHours));
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  useToast(notice, (n) => ({ kind: n.kind, content: n.text })); // components/Toasts: 4s, pause on hover, × to close
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removing, setRemoving] = useState<{ agent: Agent; openCount: number | null } | null>(null);
  const [, setTeamTick] = useState(0); // re-render after a local invite

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    load().then((next) => {
      setState(next);
      if (next.kind === "ready") setHours(savedUrgencyHours());
    });
  }, []);

  // Load once, then re-read the team quietly when something changes (e.g. a removal unassigns requests).
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    load().then((next) => {
      if (!live) return;
      setState((prev) => (next.kind === "error" && prev.kind === "ready" ? prev : next));
      // Keep what's being typed; only fill the boxes the first time.
      if (next.kind === "ready") setHours((h) => h ?? savedUrgencyHours());
    });
    return () => { live = false; };
  }, [version]);

  // ---------- What changed ----------
  const data = state.kind === "ready" ? state.data : null;
  const savedHours = data ? savedUrgencyHours() : null;
  const draftRules: Rules = { ...rules, autoEscalateHours: validHours(lateHours) ? Number(lateHours) : rules.autoEscalateHours };
  const hoursChanged = Boolean(hours && savedHours && urgencyOrder.some((u) => hours[u].trim() !== savedHours[u]));
  const dirty = hoursChanged || !sameRules(draftRules, getRules(side)) || lateHours.trim() !== String(getRules(side).autoEscalateHours);
  const hourErrors = hours ? urgencyOrder.filter((u) => !validHours(hours[u])) : [];
  const lateError = rules.autoEscalate && !validHours(lateHours);

  // The layout asks before leaving with unsaved changes; the browser asks on close or refresh.
  useEffect(() => {
    setUnsaved(dirty);
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);
  useEffect(() => () => setUnsaved(false), []);

  async function save() {
    if (!hours || !savedHours) return;
    if (hourErrors.length > 0 || lateError) {
      setShowErrors(true);
      setNotice({ kind: "error", text: "Fix the highlighted numbers, then save." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await new Promise((done) => setTimeout(done, 600)); // sample data saves at once; a real save takes a moment
      if (hoursChanged) setReplyHours(scopeOfViewer(me), { urgent: Number(hours.urgent), normal: Number(hours.normal), low: Number(hours.low) });
      saveRules(draftRules, side);
      setRules(getRules(side));
      setLateHours(String(getRules(side).autoEscalateHours));
      setHours(savedUrgencyHours());
      setShowErrors(false);
      settingsSaved(); // Inbox, Request detail and the Urgency rules board re-read reply times; auto-escalation re-checks now
      setNotice({ kind: "ok", text: isEcomdy ? "Saved. Reply due times, the urgency rules and pings now use these settings." : "Saved. Reply due times, the urgency rules and the auto-escalate rule now use these settings." });
    } catch (e) {
      setNotice({ kind: "error", text: `Couldn't save. ${errorText(e)}` });
    } finally {
      setSaving(false);
    }
  }

  /** Back to what's saved. */
  function discard() {
    if (savedHours) setHours(savedHours);
    setRules(getRules(side));
    setLateHours(String(getRules(side).autoEscalateHours));
    setShowErrors(false);
    setNotice(null);
  }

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

  const team = data ? teamWithLocal(data.team, me) : [];
  const leaderId = leaderOf(sideOfViewer(me));
  const leaderName = team.find((a) => a.id === leaderId)?.firstName ?? "Not set";

  return (
    <main className={s.page} {...entrance.attrs}>
      <header className={s.header}>
        <div className="enter-title">
          <h1>Settings</h1>
          <p className={s.lead}>{isEcomdy ? "Ecomdy's team and rules. Partners keep their own." : "Your team, your rules. Changes apply to your team only."}</p>
        </div>
      </header>


      {state.kind === "error" && (
        <div className={s.error} role="alert">
          <p>⚠ Couldn't load settings. {state.message}</p>
          <Button variant="secondary" onClick={reload}>Try again</Button>
        </div>
      )}

      {state.kind === "loading" && <Loading />}

      {data && hours && (
        <>
          {/* 1. Team */}
          <section className={`${s.card} enter`} style={enterAt(120)} aria-labelledby="team-title">
            <div className={s.cardHead}>
              <div>
                <h2 id="team-title">Team</h2>
                <p className={s.cardNote}>People who answer your customers' requests.</p>
              </div>
              <Button variant="secondary" className={s.small} onClick={() => { setNotice(null); setInviteOpen(true); }}>Invite teammate</Button>
            </div>
            <div className="admin-table-card">
            <table className={`admin-table ${s.table}`}>
              <caption className="sr-only">Team members</caption>
              <colgroup><col style={{ width: "20%" }} /><col style={{ width: "38%" }} /><col style={{ width: "14%" }} /><col style={{ width: "14%" }} /><col style={{ width: "14%" }} /></colgroup>
              <thead>
                <tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody>
                {team.map((a) => (
                  <tr key={a.id}>
                    <td className={s.strong}>{a.firstName}{a.id === me.agentId && <span className={s.muted}> (you)</span>}{a.id === leaderId && <span className={s.muted}> · Team leader</span>}</td>
                    <td className={s.email} title={a.email ?? undefined}>{a.email ?? "—"}</td>
                    <td>{a.role === "admin" ? "Admin" : "Agent"}</td>
                    <td><span className={a.status === "invited" ? s.tagInvited : s.tagActive}>{a.status === "invited" ? "Invited" : "Active"}</span></td>
                    <td className={s.actionCell}>
                      {a.id === me.agentId || a.id === leaderId
                        ? <span className={s.muted} title={a.id === me.agentId ? "You can't remove yourself" : "You can't remove the team leader"}>—</span>
                        : <Button variant="secondary" className={s.small} onClick={() => askRemove(a)}>Remove</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>

          {/* 1b. Auto-assign (read-only for now): how every request gets its owner, and who can reassign. */}
          <section className={`${s.card} enter`} style={enterAt(160)} aria-labelledby="auto-title">
            <div className={s.cardHead}>
              <div>
                <h2 id="auto-title">Auto-assign</h2>
                <p className={s.cardNote}>Every new request gets an owner straight away. Nobody has to pick requests.</p>
              </div>
              {/* Can't be turned off: a lock and "Always on", not a switch or a pill, so it doesn't look clickable. */}
              <span className={s.alwaysOn}><LockIcon />Always on</span>
            </div>
            <dl className={s.autoList}>
              <div><dt>Rule</dt><dd>Urgent first, to the least busy person. People who are Away get no new requests.</dd></div>
              <div><dt>Team leader</dt><dd>{leaderName}{leaderId === me.agentId && <span className={s.muted}> (you)</span>} · the only one who can reassign a request, with a reason.</dd></div>
            </dl>
          </section>

          {/* 2–4 in a 2-column grid: Reply times | Pings, then Escalation rules (partners) */}
          <div className={`${s.grid} enter-rows`} style={{ "--enter-rows": "200ms" } as CSSProperties}>
          {/* 2. Reply time per urgency: the one source for reply due (urgency, not topic). */}
          <section className={s.card} aria-labelledby="targets-title">
            <div>
              <h2 id="targets-title">Reply time per urgency</h2>
              <p className={s.cardNote}>How fast the first reply must be, counted from when the request came in. Working hours: Monday to Friday, 9:00 to 17:00. Reply due and the urgency rules use these.</p>
            </div>
            <div className={s.rows}>
              {urgencyOrder.map((u) => (
                <HoursRow
                  key={u}
                  label={urgencyLabel[u]}
                  value={hours[u]}
                  example={String(DEFAULT_URGENCY_HOURS[u])}
                  invalid={showErrors && hourErrors.includes(u)}
                  onChange={(v) => { setHours({ ...hours, [u]: v }); setNotice(null); }}
                />
              ))}
            </div>
          </section>

          {/* 3. Pings */}
          <section className={s.card} aria-labelledby="pings-title">
            <div>
              <h2 id="pings-title">When to ping the team</h2>
              <p className={s.cardNote}>Choose what's worth a ping, and who gets it.</p>
            </div>
            <div className={s.rows}>
              {pingLabelsFor(side).map((p) => (
                <Toggle
                  key={p.key}
                  label={p.label}
                  hint={p.hint}
                  checked={rules.pings[p.key]}
                  onChange={(on) => { setRules({ ...rules, pings: { ...rules.pings, [p.key as PingKey]: on } }); setNotice(null); }}
                />
              ))}
            </div>
            <Choice
              legend="Who gets pinged"
              value={rules.pingWho}
              options={[
                { value: "owner", label: "Owner only", hint: "Every request has an owner (auto-assign), so only that person is pinged." },
                { value: "team", label: "Whole team" },
              ]}
              onChange={(v) => { setRules({ ...rules, pingWho: v }); setNotice(null); }}
            />
          </section>

          {/* 4. Escalation rules (partners only: Ecomdy can't escalate to itself) */}
          {!isEcomdy && <section className={s.card} aria-labelledby="esc-title">
            <div>
              <h2 id="esc-title">Escalation rules</h2>
              <p className={s.cardNote}>When a request goes to Ecomdy, and who can send it.</p>
            </div>
            <div className={s.rows}>
              <Toggle
                label="Auto-escalate to Ecomdy when late"
                hint={rules.autoEscalate ? `Requests more than ${lateLimitText(validHours(lateHours) ? Number(lateHours) : rules.autoEscalateHours)} late go to Ecomdy, with the note "Auto: late".` : "Off: late requests stay with your team."}
                checked={rules.autoEscalate}
                onChange={(on) => { setRules({ ...rules, autoEscalate: on }); setNotice(null); }}
              />
              <HoursRow
                label="Late by"
                value={lateHours}
                example="8"
                disabled={!rules.autoEscalate}
                invalid={showErrors && lateError}
                onChange={(v) => { setLateHours(v); setNotice(null); }}
              />
            </div>
            <Choice
              legend="Who can escalate"
              value={rules.whoCanEscalate}
              options={[
                { value: "admins", label: "Admins only", hint: "Agents (like Mai) won't see Escalate to Ecomdy." },
                { value: "everyone", label: "Everyone" },
              ]}
              onChange={(v) => { setRules({ ...rules, whoCanEscalate: v }); setNotice(null); }}
            />
          </section>}
          </div>

          <InviteModal
            open={inviteOpen}
            takenEmails={team.flatMap((a) => (a.email ? [a.email.toLowerCase()] : []))}
            onClose={() => setInviteOpen(false)}
            onInvite={async (v) => {
              addInvite(v, me);
              setTeamTick((n) => n + 1);
              setInviteOpen(false);
              setNotice({ kind: "ok", text: `Invite sent to ${v.email}. They show as Invited until they join.` });
            }}
          />
          {dirty && (
            <div className={s.saveBar} role="region" aria-label="Unsaved changes">
              <p className={s.saveText}>You have unsaved changes</p>
              <div className={s.saveActions}>
                <Button variant="secondary" onClick={discard} disabled={saving}>Discard</Button>
                <WorkButton onClick={save} loading={saving}>Save changes</WorkButton>
              </div>
            </div>
          )}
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

// ---------- Pieces ----------

function HoursRow({ label, value, example, invalid, disabled, onChange }: {
  label: string; value: string; example: string; invalid?: boolean; disabled?: boolean; onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className={[s.row, disabled && s.rowOff].filter(Boolean).join(" ")}>
      <label htmlFor={id} className={s.rowLabel}>{label}</label>
      <span className={s.hoursField}>
        <input
          id={id}
          className={s.hours}
          inputMode="numeric"
          value={value}
          placeholder={example}
          disabled={disabled}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={`${id}-unit${invalid ? ` ${id}-err` : ""}`}
          onChange={(e) => onChange(e.target.value)}
        />
        <span id={`${id}-unit`} className={s.unit}>working hours</span>
      </span>
      {invalid && <p id={`${id}-err`} className={s.fieldError}>⚠ Enter whole hours, 1 to 80.</p>}
    </div>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className={s.row}>
      <span className={s.rowText}>
        <span id={`${id}-l`} className={s.rowLabel}>{label}</span>
        {hint && <span id={`${id}-h`} className={s.rowHint}>{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        aria-describedby={hint ? `${id}-h` : undefined}
        className={s.switch}
        onClick={() => onChange(!checked)}
      >
        <span className={s.knob} aria-hidden="true" />
        <span className={s.switchText} aria-hidden="true">{checked ? "On" : "Off"}</span>
      </button>
    </div>
  );
}

function Choice<T extends string>({ legend, value, options, onChange }: {
  legend: string; value: T; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className={s.choices}>
      <legend className="admin-label">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className={s.choice}>
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span>{o.label}{o.hint && <span className={s.rowHint}> {o.hint}</span>}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Loading() {
  return (
    <div className={s.skeleton} aria-busy="true">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className={s.card} aria-hidden="true">
          <span className={s.bar} style={{ width: "30%" }} />
          <span className={s.bar} />
          <span className={s.bar} style={{ width: "70%" }} />
        </div>
      ))}
      <span className="sr-only" role="status">Loading settings…</span>
    </div>
  );
}

/** One item's entrance delay (lib/motion useEntrance, theme.css .enter). */
const enterAt = (ms: number) => ({ "--enter-delay": `${ms}ms` }) as CSSProperties;
