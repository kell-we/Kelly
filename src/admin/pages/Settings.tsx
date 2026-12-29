import { useCallback, useEffect, useId, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Button } from "@shared/components";
import { WorkButton } from "../components/WorkButton";
import { api } from "@shared/api";
import type { Agent } from "@shared/types";
import { LockIcon } from "../components/ListCells";
import { BASE_PATH, me } from "../lib/me";
import {
  getRules, isActiveMember, lateLimitText, pingLabels, saveRules, setUnsaved, type PingKey, type Rules,
} from "../lib/settings";
import { DEFAULT_URGENCY_HOURS, replyHours, setReplyHours, urgencyLabel, urgencyOrder, type Urgency } from "../lib/urgencyRules";
import { useSession } from "../lib/session";
import { changed, useRequestsVersion } from "../lib/store";
import { leaderId } from "../lib/owners";
import { useEntrance } from "../lib/motion";
import { useToast } from "../components/Toasts";
import s from "./Settings.module.css";

/**
 * A6 · Settings: the team's rules. Cards on one page. Reply time per urgency and pings are saved together: when something
 * changed, a bar sticks to the bottom of the screen with Discard and the one primary button, "Save changes".
 * People and the Team leader are on the Accounts page.
 *
 * Reply time per urgency (Sơn: urgency, not time): Urgent / Normal / Low hours. Every reply due and the Urgency rules
 * board use them (lib/urgencyRules). Agents get the admins-only note.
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

/** The saved reply time per urgency, as text for the boxes. */
const savedUrgencyHours = (): Hours => {
  const h = replyHours();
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
      .then((team) => { if (live) setAdmins(team.filter((a) => a.role === "admin" && isActiveMember(a)).map((a) => a.firstName)); })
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
        <p className={s.cardNote}>{admins === null ? "\u00a0" : `Ask ${who} if a reply time or ping should change.`}</p>
      </div>
    </main>
  );
}

function SettingsForm() {
  const [state, setState] = useState<State>({ kind: "loading" });
  // Entrance on first load (lib/motion): title, then the cards one by one.
  const entrance = useEntrance(state.kind !== "loading");
  const [hours, setHours] = useState<Hours | null>(null);
  const [rules, setRules] = useState<Rules>(() => getRules());
  /** Auto-escalation hours, as typed. */
  const [lateHours, setLateHours] = useState(() => String(getRules().autoEscalateHours));
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  useToast(notice, (n) => ({ kind: n.kind, content: n.text })); // components/Toasts: 4s, pause on hover, × to close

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
  const hoursChanged = Boolean(hours && savedHours && urgencyOrder.some((u) => hours[u].trim() !== savedHours[u]));
  const dirty = hoursChanged || !sameRules(rules, getRules()) || lateHours.trim() !== String(getRules().autoEscalateHours);
  const lateError = !validHours(lateHours);
  const hourErrors = hours ? urgencyOrder.filter((u) => !validHours(hours[u])) : [];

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
      if (hoursChanged) setReplyHours({ urgent: Number(hours.urgent), normal: Number(hours.normal), low: Number(hours.low) });
      saveRules({ ...rules, autoEscalateHours: Number(lateHours) });
      setRules(getRules());
      setLateHours(String(getRules().autoEscalateHours));
      setHours(savedUrgencyHours());
      setShowErrors(false);
      changed(); // Inbox, Request detail and the Urgency rules board re-read reply times
      setNotice({ kind: "ok", text: "Saved. Your new settings are on now." });
    } catch (e) {
      setNotice({ kind: "error", text: `Couldn't save. ${errorText(e)}` });
    } finally {
      setSaving(false);
    }
  }

  /** Back to what's saved. */
  function discard() {
    if (savedHours) setHours(savedHours);
    setRules(getRules());
    setLateHours(String(getRules().autoEscalateHours));
    setShowErrors(false);
    setNotice(null);
  }

  const leader = leaderId();
  const leaderName = data?.team.find((a) => a.id === leader)?.firstName ?? "Not set";

  return (
    <main className={s.page} {...entrance.attrs}>
      <header className={s.header}>
        <div className="enter-title">
          <h1>Settings</h1>
          <p className={s.lead}>Rules for the Ecomdy team.</p>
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
          {/* 1. Auto-assign (read-only for now): how every request gets its owner, and who can reassign. */}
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
              <div><dt>Team leader</dt><dd>{leaderName}{leader === me.agentId && <span className={s.muted}> (you)</span>} · the only one at Ecomdy who can reassign a request, with a reason. <Link to={`${BASE_PATH}/accounts`}>Change in Accounts</Link></dd></div>
            </dl>
          </section>

          {/* 2 and 3 side by side: Reply times | Pings */}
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
              {pingLabels.map((p) => (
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
          </div>

          {/* 4. Late partner requests come to Ecomdy by themselves (lib/store). */}
          <section className={`${s.card} enter`} style={enterAt(240)} aria-labelledby="late-title">
            <div>
              <h2 id="late-title">Late partner requests</h2>
              <p className={s.cardNote}>Late requests always show as late to the partner, with a reminder. Partners can escalate them by hand. Late appeals never move by themselves.</p>
            </div>
            <div className={s.rows}>
              <Toggle label="Escalate late requests automatically"
                hint={rules.autoEscalate && !lateError ? `More than ${lateLimitText(Number(lateHours))} after the reply was due.` : rules.autoEscalate ? undefined : "Off: late requests stay with the partner."}
                checked={rules.autoEscalate} onChange={(on) => { setRules({ ...rules, autoEscalate: on }); setNotice(null); }} />
              <HoursRow label="Escalate when it's late by more than" value={lateHours} example="8" invalid={showErrors && lateError} disabled={!rules.autoEscalate}
                onChange={(v) => { setLateHours(v); setNotice(null); }} />
            </div>
          </section>

          {dirty && (
            <div className={s.saveBar} role="region" aria-label="Unsaved changes">
              <p className={s.saveText}>You have unsaved changes</p>
              <div className={s.saveActions}>
                <Button variant="secondary" onClick={discard} disabled={saving}>Discard</Button>
                <WorkButton onClick={save} loading={saving} loadingLabel="Saving…">Save changes</WorkButton>
              </div>
            </div>
          )}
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
