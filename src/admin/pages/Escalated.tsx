import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import { api } from "@shared/api";
import type { Agent, Conversation, ID, Partner, Product, ReplyTimeTarget } from "@shared/types";
import { Dropdown } from "../components/Dropdown";
import { EmailCell, LockIcon, RequestCell } from "../components/ListCells";
import { StatCards, StatCardsLoading, StatChip } from "../components/StatCards";
import { SplitView, ViewSwitch, listMorphClass, useListView } from "../components/SplitView";
import { WhyText } from "../components/WhyPill";
import { basePath, me } from "../lib/me";
import {
  byUrgency, isEscalatedToEcomdy, isShownProduct, replyDueText, toRow, whyEscalated, whyLabel, type InboxRow, type WhyEscalated,
} from "../lib/requests";
import { requests, runAutoEscalation, useRequestsVersion, withLocal } from "../lib/store";
import { fullDateText, todayLabel } from "../lib/time";
import { inStat, isStatId, lastWeekNote, nextDueNote, oldestLateNote, sinceNote, solvedTimes, statLabel, type StatId } from "../lib/stats";
import { useFlash, usePresent } from "../lib/motion";
import { UrgencyPill } from "../components/UrgencyPill";
import s from "./Inbox.module.css";
import e from "./Escalated.module.css";

/**
 * A7a · Escalated (Ecomdy). Ecomdy's ONLY window into partner requests: the ones a partner escalated,
 * or that went up automatically because nobody replied in time. Privacy rule: nothing else from a partner shows.
 * Sorted by urgency (Urgent → Normal → Low), oldest first in each group, Solved at the bottom. Filters live in the address (?partner=…&product=…&why=…),
 * so Back from a request keeps them.
 */

interface Loaded {
  conversations: Conversation[];
  team: Agent[];
  partners: Partner[];
  products: Product[];
  targets: ReplyTimeTarget[];
}

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Loaded };

interface EscalatedRow extends InboxRow {
  partnerId: ID;
  partnerName: string;
  why: WhyEscalated;
  conversation: Conversation;
}

const ESCALATED_STATS: StatId[] = ["late", "unassigned", "today", "solved"];

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : "Something went wrong. Try again.");

export function Escalated() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  // After "Send back to partner", Request detail comes back here with the result.
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<ID | null>(null);
  const [flashId, flash] = useFlash(); // the row just assigned
  const toast = usePresent(notice); // fades out for 150ms after it's cleared
  const toastError = usePresent(noticeError);
  const base = basePath();
  const [view, setView] = useListView(); // Table (default) or Split, remembered for this browser

  const load = useCallback(async (): Promise<State> => {
    try {
      await runAutoEscalation(); // late partner requests arrive before the list is shown
      const [conversations, team, partners, products, targets] = await Promise.all([
        api.listConversations(me, { escalated: true }),
        api.listTeam(me),
        api.listPartners(),
        api.listProducts(),
        api.listReplyTimeTargets(me),
      ]);
      // Double check the privacy rule: escalated partner requests only (never an appeal, never Ecomdy's own).
      return { kind: "ready", data: { conversations: conversations.filter(isEscalatedToEcomdy), team, partners, products, targets } };
    } catch (err) {
      return { kind: "error", message: errorText(err) };
    }
  }, []);

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    load().then(setState);
  }, [load]);

  // Load, and re-read quietly whenever a request changes (assign, reply, send back, auto-escalation).
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    load().then((next) => {
      if (!live) return;
      setState((prev) => (next.kind === "error" && prev.kind === "ready" ? prev : next));
    });
    return () => { live = false; };
  }, [load, version]);

  function setParam(key: "partner" | "product" | "why" | "stat", value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
    setNotice(null);
  }

  /** A stat card: show only its rows. Same card again clears it. */
  function toggleStat(id: StatId) {
    setParam("stat", stat === id ? "" : id);
  }

  function clearFilters() {
    setParams(new URLSearchParams(), { replace: true });
  }

  /** Same pattern as the partner Inbox: take an unowned request; the row stays where it is (sorted by urgency). */
  async function assignToMe(id: ID) {
    setAssigning(id);
    setNotice(null);
    setNoticeError(null);
    try {
      const updated = await requests.assignToMe(id);
      setState((st) =>
        st.kind === "ready"
          ? { ...st, data: { ...st.data, conversations: st.data.conversations.map((c) => (c.id === id ? updated : c)) } }
          : st,
      );
      setNotice("Assigned to you.");
      flash(id);
    } catch (err) {
      setNoticeError(errorText(err));
    } finally {
      setAssigning(null);
    }
  }

  // ---------- Derived data ----------
  const data = state.kind === "ready" ? state.data : null;
  const conversations = data ? data.conversations.map(withLocal) : [];
  const solved = solvedTimes(conversations);
  const allRows: EscalatedRow[] = data
    ? conversations.map((c) => {
        const partner = data.partners.find((p) => p.id === c.partnerId);
        return {
          ...toRow(me, c, data),
          partnerId: c.partnerId ?? "",
          partnerName: partner?.name ?? "—",
          why: whyEscalated(c),
          conversation: c,
        };
      })
    : [];

  const partnerOptions = data ? data.partners.filter((p) => allRows.some((r) => r.partnerId === p.id)) : [];
  // Two partners can both have a "Billing": say whose it is.
  const productOptions = data
    ? data.products
        .filter((p) => isShownProduct(p) && allRows.some((r) => r.productId === p.id))
        .map((p) => {
          const owner = data.partners.find((pt) => pt.productIds.includes(p.id));
          const sameName = data.products.filter((x) => x.name === p.name).length > 1;
          return { value: p.id, label: sameName && owner ? `${p.name} · ${owner.name}` : p.name };
        })
    : [];
  const partnerParam = partnerOptions.some((p) => p.id === params.get("partner")) ? params.get("partner")! : "";
  const productParam = productOptions.some((p) => p.value === params.get("product")) ? params.get("product")! : "";
  const whyParam = params.get("why") === "auto" || params.get("why") === "partner" ? params.get("why")! : "";
  const statParam = params.get("stat");
  const stat: StatId | null = isStatId(statParam, ESCALATED_STATS) ? statParam : null;
  const chip = usePresent(stat); // the "Showing: … ✕" chip fades out when cleared
  const filtersOn = Boolean(partnerParam || productParam || whyParam || stat);
  const now = new Date();

  // Stat cards count the rows the dropdowns leave; a clicked card then narrows the table.
  const dropdownRows = allRows
    .filter((r) => (!partnerParam || r.partnerId === partnerParam) && (!productParam || r.productId === productParam) && (!whyParam || r.why === whyParam));
  const isIn = (r: EscalatedRow, id: StatId) => inStat(r, id, solved.get(r.id) ?? null, now);
  const statCount = (id: StatId) => dropdownRows.filter((r) => isIn(r, id)).length;
  const rows = (stat ? dropdownRows.filter((r) => isIn(r, stat)) : dropdownRows).sort(byUrgency);
  // Header line: every open escalated request (not affected by filters), like the sidebar count.
  const allOpen = allRows.filter((r) => !r.done).length;
  const backSearch = params.toString() ? `?${params}` : "";

  const emptyNode = (
    <>
      <p>{filtersOn ? "No escalated requests match these filters." : "No escalated requests. When a partner escalates one, it shows up here."}</p>
      {filtersOn && <Button variant="link" onClick={clearFilters}>Clear filters</Button>}
    </>
  );

  function openRow(ev: MouseEvent<HTMLTableRowElement>, id: ID) {
    if ((ev.target as HTMLElement).closest("a, button")) return;
    navigate(`${base}/escalated/${id}`, { state: { from: backSearch } });
  }

  return (
    <main className={`${s.inbox} ${s.listPage}`}>
      <header className={s.header}>
        <div className={s.titleBlock}>
          <h1>Escalated</h1>
          <p className={s.subtitle}>
            {data && `${allOpen} open ${allOpen === 1 ? "request" : "requests"} · `}{todayLabel()}
          </p>
        </div>
        {data && (
          <div className={s.filters}>
            <Dropdown chip label="Partner" value={partnerParam} onChange={(v) => setParam("partner", v)}
              options={[{ value: "", label: "All partners" }, ...partnerOptions.map((p) => ({ value: p.id, label: p.name }))]} />
            <Dropdown chip label="Product" value={productParam} onChange={(v) => setParam("product", v)}
              options={[{ value: "", label: "All products" }, ...productOptions]} />
            <Dropdown chip label="Why escalated" value={whyParam} onChange={(v) => setParam("why", v)}
              options={[{ value: "", label: "Any reason" }, { value: "partner", label: whyLabel.partner }, { value: "auto", label: whyLabel.auto }]} />
          </div>
        )}
      </header>

      {state.kind === "loading" && <StatCardsLoading labels={ESCALATED_STATS.map((id) => statLabel[id])} />}
      {data && (
        <StatCards
          active={stat}
          onToggle={toggleStat}
          cards={ESCALATED_STATS.map((id) => ({
            id,
            label: statLabel[id],
            value: statCount(id),
            // Notes use the same rows as the numbers (dropdowns applied).
            note: id === "late" ? oldestLateNote(dropdownRows, now)
              : id === "today" ? nextDueNote(dropdownRows, now)
              : id === "solved" ? lastWeekNote(dropdownRows, solved, now)
              // Unassigned: since the oldest one reached Ecomdy.
              : sinceNote(dropdownRows.filter((r) => isIn(r, "unassigned")).flatMap((r) => (r.conversation.escalation ? [r.conversation.escalation.at] : [])), now),
          }))}
        />
      )}

      <div className={s.viewRow}><ViewSwitch view={view} onChange={setView} /></div>

      <section className={s.panel} aria-label="Escalated requests">
        {data && chip.item && <StatChip id={chip.item} leaving={chip.leaving} onClear={() => setParam("stat", "")} />}
        {toast.item && (
          <p key={toast.item} className={`${s.noticeOk} ${toast.leaving ? "motion-leave" : "motion-toast"}`} role={toast.leaving ? undefined : "status"}>{toast.item}</p>
        )}
        {toastError.item && (
          <p key={toastError.item} className={`${s.noticeError} ${toastError.leaving ? "motion-leave" : "motion-toast"}`} role={toastError.leaving ? undefined : "alert"}>⚠ {toastError.item}</p>
        )}

        {state.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load escalated requests. {state.message}</p>
            <Button variant="secondary" onClick={reload}>Retry</Button>
          </div>
        )}

        {state.kind === "loading" && <LoadingTable />}

        {data && view === "split" && (
          <SplitView
            rows={rows}
            team={data.team}
            now={now}
            hrefFor={(id) => `${base}/escalated/${id}`}
            backSearch={backSearch}
            canAssign={(r) => !r.assigneeId && !r.done}
            whyText={(r) => whyLabel[whyEscalated(r.conversation)]}
            metaAfter={(r) => <UrgencyPill urgency={r.urgency} small />}
            assigningId={assigning}
            onAssign={assignToMe}
            notify={(text) => { setNoticeError(null); setNotice(text); }}
            empty={emptyNode}
          />
        )}

        {data && view === "table" && rows.length === 0 && <div className={`${s.empty} ${listMorphClass}`}>{emptyNode}</div>}

        {data && view === "table" && rows.length > 0 && (
          // listMorphClass: this card morphs into Split's left column (and back) when the view changes.
          <div className={`${s.card} ${listMorphClass}`}>
            <table className={`${s.table} ${e.table}`}>
              <caption className="sr-only">Escalated partner requests. Sorted by urgency, oldest first in each group.</caption>
              <Head />
              <tbody>
                {rows.map((r) => (
                  <Row key={r.id} row={r} now={now} base={base} backSearch={backSearch}
                    assigning={assigning === r.id} onAssign={() => assignToMe(r.id)} onOpen={(ev) => openRow(ev, r.id)}
                    flash={flashId === r.id} />
                ))}
              </tbody>
            </table>
            <footer className={s.footer}>
              <span>Sorted by urgency · Oldest first in each group</span>
              <span aria-live="polite">Showing {rows.length} of {allRows.length}</span>
            </footer>
          </div>
        )}

        <p className={e.privacy}>
          <LockIcon /> You only see partner requests that were escalated. Partners' other requests stay private.
        </p>
      </section>
    </main>
  );
}

function Head() {
  return (
    <thead>
      <tr>
        <th scope="col">Request</th>
        <th scope="col">Partner</th>
        <th scope="col">Customer email</th>
        <th scope="col">Product</th>
        <th scope="col">Why escalated</th>
        <th scope="col">Owner</th>
        <th scope="col">Reply due</th>
      </tr>
    </thead>
  );
}

function Row({ row, now, base, backSearch, assigning, onAssign, onOpen, flash }: {
  flash: boolean;
  row: EscalatedRow; now: Date; base: string; backSearch: string; assigning: boolean; onAssign: () => void;
  onOpen: (ev: MouseEvent<HTMLTableRowElement>) => void;
}) {
  // Nobody owns it and it isn't solved: "Assign to me" instead of "—".
  const canAssign = !row.assigneeId && !row.done;
  const owner = row.assigneeId === me.agentId && row.ownerLabel !== "—" ? `${row.ownerLabel} (you)` : row.ownerLabel;
  const dueText = row.done ? "Solved" : replyDueText(row, now);
  return (
    <tr className={[s.row, row.overdue && !row.done && s.late, row.done && s.solvedRow, flash && "motion-flash"].filter(Boolean).join(" ")} onClick={onOpen}>
      <RequestCell to={`${base}/escalated/${row.id}`} from={backSearch} title={row.title} product={row.productName}
        meta={<span className={s.metaLine}>#{row.id}<UrgencyPill urgency={row.urgency} small /></span>} />
      <td>{row.partnerName}</td>
      <EmailCell email={row.email} verified={row.emailVerified} />
      <td>{row.productName}</td>
      <td><WhyText c={row.conversation} /></td>
      <td>
        {canAssign ? (
          <Button variant="secondary" className={s.small} loading={assigning} loadingLabel="Assigning…"
            onClick={(ev: MouseEvent<HTMLButtonElement>) => { ev.stopPropagation(); onAssign(); }}>
            Assign to me
          </Button>
        ) : owner}
      </td>
      <td className={s.due} title={row.dueAt && !row.done ? `Due ${fullDateText(row.dueAt)}` : undefined}>
        {row.overdue && !row.done ? <strong className={s.lateText}>{dueText}<span className="sr-only"> (late)</span></strong> : dueText}
      </td>
    </tr>
  );
}

function LoadingTable() {
  return (
    <div className={s.card}>
      <table className={`${s.table} ${e.table}`} aria-busy="true">
        <caption className="sr-only">Loading escalated requests…</caption>
        <Head />
        <tbody aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: 7 }, (_, j) => (
                <td key={j}><span className={s.bar} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr-only" role="status">Loading escalated requests…</span>
    </div>
  );
}
