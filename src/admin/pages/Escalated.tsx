import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import { api } from "@shared/api";
import type { Agent, Conversation, ID, Partner, Product, ReplyTimeTarget } from "@shared/types";
import { Dropdown } from "../components/Dropdown";
import { StatCards, StatCardsLoading, StatChip } from "../components/StatCards";
import { WhyPill } from "../components/WhyPill";
import { basePath, me } from "../lib/me";
import {
  byReplyDue, isEscalatedToEcomdy, isShownProduct, replyDueText, toRow, whyEscalated, whyLabel, type InboxRow, type WhyEscalated,
} from "../lib/requests";
import { requests, runAutoEscalation, useRequestsVersion, withLocal } from "../lib/store";
import { inStat, isStatId, solvedTimes, statLabel, type StatId } from "../lib/stats";
import s from "./Inbox.module.css";
import e from "./Escalated.module.css";

/**
 * A7a · Escalated (Ecomdy). Ecomdy's ONLY window into partner requests: the ones a partner escalated,
 * or that went up automatically because nobody replied in time. Privacy rule: nothing else from a partner shows.
 * Sorted by reply due, late first, Solved at the bottom. Filters live in the address (?partner=…&product=…&why=…),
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
  const base = basePath();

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

  /** Same pattern as the partner Inbox: take an unowned request; the row stays where it is (sorted by reply due). */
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
  const filtersOn = Boolean(partnerParam || productParam || whyParam || stat);
  const now = new Date();

  // Stat cards count the rows the dropdowns leave; a clicked card then narrows the table.
  const dropdownRows = allRows
    .filter((r) => (!partnerParam || r.partnerId === partnerParam) && (!productParam || r.productId === productParam) && (!whyParam || r.why === whyParam));
  const isIn = (r: EscalatedRow, id: StatId) => inStat(r, id, solved.get(r.id) ?? null, now);
  const statCount = (id: StatId) => dropdownRows.filter((r) => isIn(r, id)).length;
  const rows = (stat ? dropdownRows.filter((r) => isIn(r, stat)) : dropdownRows).sort(byReplyDue);
  const openCount = rows.filter((r) => !r.done).length;
  const backSearch = params.toString() ? `?${params}` : "";

  function openRow(ev: MouseEvent<HTMLTableRowElement>, id: ID) {
    if ((ev.target as HTMLElement).closest("a, button")) return;
    navigate(`${base}/escalated/${id}`, { state: { from: backSearch } });
  }

  return (
    <main className={s.inbox}>
      <header className={s.header}>
        <h1>Escalated</h1>
        {data && (
          <div className={s.filters}>
            <Dropdown label="Partner" value={partnerParam} onChange={(v) => setParam("partner", v)}
              options={[{ value: "", label: "All partners" }, ...partnerOptions.map((p) => ({ value: p.id, label: p.name }))]} />
            <Dropdown label="Product" value={productParam} onChange={(v) => setParam("product", v)}
              options={[{ value: "", label: "All products" }, ...productOptions]} />
            <Dropdown label="Why escalated" value={whyParam} onChange={(v) => setParam("why", v)}
              options={[{ value: "", label: "Any reason" }, { value: "partner", label: whyLabel.partner }, { value: "auto", label: whyLabel.auto }]} />
          </div>
        )}
      </header>

      {state.kind === "loading" && <StatCardsLoading labels={ESCALATED_STATS.map((id) => statLabel[id])} />}
      {data && (
        <StatCards
          active={stat}
          onToggle={toggleStat}
          cards={ESCALATED_STATS.map((id) => ({ id, label: statLabel[id], value: statCount(id) }))}
        />
      )}

      <section className={s.panel} aria-label="Escalated requests">
        {data && stat && <StatChip id={stat} onClear={() => setParam("stat", "")} />}
        {notice && <p className={s.noticeOk} role="status">{notice}</p>}
        {noticeError && <p className={s.noticeError} role="alert">⚠ {noticeError}</p>}

        {state.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load escalated requests. {state.message}</p>
            <Button variant="secondary" onClick={reload}>Retry</Button>
          </div>
        )}

        {state.kind === "loading" && <LoadingTable />}

        {data && rows.length === 0 && (
          <div className={s.empty}>
            <p>{filtersOn ? "No escalated requests match these filters." : "No escalated requests. When a partner escalates one, it shows up here."}</p>
            {filtersOn && <Button variant="link" onClick={clearFilters}>Clear filters</Button>}
          </div>
        )}

        {data && rows.length > 0 && (
          <div className={s.card}>
            <table className={`${s.table} ${e.table}`}>
              <caption className="sr-only">Escalated partner requests. Sorted by reply due, late first.</caption>
              <Head />
              <tbody>
                {rows.map((r) => (
                  <Row key={r.id} row={r} now={now} base={base} backSearch={backSearch}
                    assigning={assigning === r.id} onAssign={() => assignToMe(r.id)} onOpen={(ev) => openRow(ev, r.id)} />
                ))}
              </tbody>
            </table>
            <footer className={s.footer}>
              <span>Sorted by reply due · Late first</span>
              <span aria-live="polite">{openCount} open · {rows.length} in all</span>
            </footer>
          </div>
        )}

        <p className={e.privacy}>
          <span aria-hidden="true">🔒 </span>You only see partner requests that were escalated. Partners' other requests stay private.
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

function Row({ row, now, base, backSearch, assigning, onAssign, onOpen }: {
  row: EscalatedRow; now: Date; base: string; backSearch: string; assigning: boolean; onAssign: () => void;
  onOpen: (ev: MouseEvent<HTMLTableRowElement>) => void;
}) {
  // Nobody owns it and it isn't solved: "Assign to me" instead of "—".
  const canAssign = !row.assigneeId && !row.done;
  const owner = row.assigneeId === me.agentId && row.ownerLabel !== "—" ? `${row.ownerLabel} (you)` : row.ownerLabel;
  const dueText = row.done ? "Solved" : replyDueText(row, now);
  return (
    <tr className={[s.row, row.overdue && !row.done && s.late, row.done && s.solvedRow].filter(Boolean).join(" ")} onClick={onOpen}>
      <td className={s.requestCell}>
        <Link to={`${base}/escalated/${row.id}`} state={{ from: backSearch }} className={s.requestTitle} title={row.title}>{row.title}</Link>
        <span className={s.meta}>#{row.id}</span>
      </td>
      <td>{row.partnerName}</td>
      <td>
        <span className={s.email}>{row.email}</span>
        <span className={row.emailVerified ? s.tagVerified : s.tagMissing}>
          {row.emailVerified ? "Email ✓ verified" : <><span aria-hidden="true">⚠ </span>not found</>}
        </span>
      </td>
      <td>{row.productName}</td>
      <td><WhyPill c={row.conversation} /></td>
      <td>
        {canAssign ? (
          <Button variant="secondary" className={s.small} loading={assigning} loadingLabel="Assigning…"
            onClick={(ev: MouseEvent<HTMLButtonElement>) => { ev.stopPropagation(); onAssign(); }}>
            Assign to me
          </Button>
        ) : owner}
      </td>
      <td className={s.due} title={row.dueAt && !row.done ? row.dueAt.toLocaleString() : undefined}>
        {row.overdue && !row.done ? <strong className={s.lateText}>⚠ {dueText}<span className="sr-only"> (late)</span></strong> : dueText}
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
