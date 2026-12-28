import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import { api } from "../lib/adminApi";
import type { Agent, Conversation, ID, Partner, Product, ReplyTimeTarget } from "@shared/types";
import { CountBadge } from "../components/CountBadge";
import { Dropdown } from "../components/Dropdown";
import { EmailCell, LockIcon, RequestCell } from "../components/ListCells";
import { StatCards, StatCardsLoading, StatChip } from "../components/StatCards";
import { SplitView, ViewSwitch, listMorphClass, useListView } from "../components/SplitView";
import { WhyText } from "../components/WhyPill";
import { basePath, me } from "../lib/me";
import {
  byUrgency, isEscalatedToEcomdy, isShownProduct, toRow, whyEscalated, whyLabel, type InboxRow, type WhyEscalated,
} from "../lib/requests";
import { runAutoEscalation, useRequestsVersion, withLocal } from "../lib/store";
import { todayLabel } from "../lib/time";
import { inStat, isStatId, lastWeekNote, nextDueNote, oldestLateNote, sinceNote, solvedTimes, statLabel, type StatId } from "../lib/stats";
import { useEntrance, usePresent, useSwapFade, useTabIndicator } from "../lib/motion";
import { BulkBar, CheckCell, CheckHead, RowActions, UrgencyPick, inControl, rowProps, useBulk, useListKeys, type Bulk } from "../components/ListTools";
import { OwnerName } from "../components/OwnerName";
import { PreviewPanel } from "../components/PreviewPanel";
import { useRequestActions, type RequestActions } from "../components/RequestActions";
import { UrgencyPill } from "../components/UrgencyPill";
import { DueCell } from "../components/DueCell";
import { useToast } from "../components/Toasts";
import s from "./Inbox.module.css";
import e from "./Escalated.module.css";

/**
 * A7a · Escalated (Ecomdy). Ecomdy's ONLY window into partner requests: the ones a partner escalated,
 * or that went up automatically because nobody replied in time. Privacy rule: nothing else from a partner shows.
 * Two tabs: Open (the default) and Solved (?tab=solved), so solved requests never mix into the open list.
 * Open is sorted with "Very late" (over 1 working day late) on top, then by urgency (Urgent → Normal → Low), oldest first in each group.
 * Filters live in the address (?tab=…&partner=…&product=…&why=…), so Back from a request keeps them.
 * One set of rows for every number: the sidebar's Escalated count = the Open tab with no filters = the subtitle;
 * "Solved this week" (here and on the Overview) = the Solved tab's rows solved since Monday.
 */

type EscTab = "open" | "solved";
const escTabs: { id: EscTab; label: string }[] = [
  { id: "open", label: "Open" },
  // Every solved request, whenever it was solved. "Solved this week" (the card) counts this week's only.
  { id: "solved", label: "All solved" },
];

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

// "Assigned to you" replaced "Unassigned": every escalated request is auto-assigned to Ecomdy staff on arrival.
const ESCALATED_STATS: StatId[] = ["late", "mine", "today", "solved"];

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : "Something went wrong. Try again.");

export function Escalated() {
  const [state, setState] = useState<State>({ kind: "loading" });
  // Entrance on first load (lib/motion); later filter / sort / search changes only crossfade the list.
  const entrance = useEntrance(state.kind !== "loading", { cards: ESCALATED_STATS.length, tabs: true });
  const [params, setParams] = useSearchParams();
  const listFade = useSwapFade(params.toString());
  const navigate = useNavigate();
  const location = useLocation();
  // After "Send back to partner", Request detail comes back here with the result.
  const [notice, setNotice] = useState<string | null>((location.state as { notice?: string } | null)?.notice ?? null);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  // components/Toasts: success 4s (pause on hover), errors stay until closed.
  useToast(notice, (n) => ({ kind: "ok", content: n }));
  useToast(noticeError, (n) => ({ kind: "error", content: n }));
  const base = basePath();
  const [view, setView] = useListView(); // Table (default) or Split, remembered for this browser
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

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

  // Load, and re-read quietly whenever a request changes (reassign, reply, send back, auto-escalation).
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    load().then((next) => {
      if (!live) return;
      setState((prev) => (next.kind === "error" && prev.kind === "ready" ? prev : next));
    });
    return () => { live = false; };
  }, [load, version]);

  function setParam(key: "tab" | "partner" | "product" | "why" | "stat", value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
    setNotice(null);
  }

  /** A stat card: show only its rows, on the tab they live in (Solved this week → Solved). Same card again clears it. */
  function toggleStat(id: StatId) {
    const next = new URLSearchParams(params);
    if (stat === id) next.delete("stat");
    else { next.set("stat", id); if (id === "solved") next.set("tab", "solved"); else next.delete("tab"); }
    setParams(next, { replace: true });
    setNotice(null);
  }

  function onTabKey(ev: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    ev.preventDefault();
    const nextTab = escTabs[(index + step + escTabs.length) % escTabs.length];
    pickTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

  /** Switching tab drops a card filter that belongs to the other tab. */
  function pickTab(id: EscTab) {
    const next = new URLSearchParams(params);
    if (id === "open") next.delete("tab"); else next.set("tab", id);
    if (stat && (stat === "solved") !== (id === "solved")) next.delete("stat");
    setParams(next, { replace: true });
    setNotice(null);
  }

  function clearFilters() {
    setParams(new URLSearchParams(), { replace: true });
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
  // Also "urgent" and "waiting", from the Overview's cards (no tile here for them).
  const stat: StatId | null = isStatId(statParam, [...ESCALATED_STATS, "urgent", "waiting"]) ? statParam : null;
  // "Solved this week" lives on the Solved tab; every other card on Open.
  const tab: EscTab = stat === "solved" || params.get("tab") === "solved" ? "solved" : "open";
  // Sliding underline under the selected tab (counts change tab widths, so re-measure when data or filters change).
  const tabsRef = useTabIndicator(tab, state, params.toString());
  const chip = usePresent(stat); // the "Showing: … ✕" chip fades out when cleared
  const filtersOn = Boolean(partnerParam || productParam || whyParam || stat);
  const now = new Date();

  // Stat cards count the rows the dropdowns leave; a clicked card then narrows the table.
  const dropdownRows = allRows
    .filter((r) => (!partnerParam || r.partnerId === partnerParam) && (!productParam || r.productId === productParam) && (!whyParam || r.why === whyParam));
  const isIn = (r: EscalatedRow, id: StatId) => inStat(r, id, solved.get(r.id) ?? null, now);
  const statCount = (id: StatId) => dropdownRows.filter((r) => isIn(r, id)).length;
  const inEscTab = (r: EscalatedRow, t: EscTab) => (t === "solved" ? r.done : !r.done);
  const tabCounts: Record<EscTab, number> = {
    open: dropdownRows.filter((r) => inEscTab(r, "open")).length,
    solved: dropdownRows.filter((r) => inEscTab(r, "solved")).length,
  };
  const tabRows = dropdownRows.filter((r) => inEscTab(r, tab));
  // Solved tab: newest solved first. Open: very late first, then urgency (lib/requests byUrgency).
  const rows = (stat ? tabRows.filter((r) => isIn(r, stat)) : tabRows)
    .sort(tab === "solved" ? (a, b) => (solved.get(b.id)?.getTime() ?? 0) - (solved.get(a.id)?.getTime() ?? 0) : byUrgency);
  // Header line: every open escalated request (not affected by filters), like the sidebar count.
  const allOpen = allRows.filter((r) => !r.done).length;
  const backSearch = params.toString() ? `?${params}` : "";

  const emptyNode = (
    <>
      <p>{stat === "solved" && !partnerParam && !productParam && !whyParam && tabCounts.solved > 0
        ? `Nothing solved this week. ${tabCounts.solved} solved earlier: clear the filter to see ${tabCounts.solved === 1 ? "it" : "them"}.`
        : filtersOn ? "No escalated requests match these filters."
        : tab === "solved" ? "No solved escalated requests yet."
        : "No open escalated requests. When a partner escalates one, it shows up here."}</p>
      {filtersOn && <Button variant="link" onClick={clearFilters}>Clear filters</Button>}
    </>
  );

  function openRow(ev: MouseEvent<HTMLTableRowElement>, id: ID) {
    if (!inControl(ev)) open(id);
  }
  const open = (id: ID) => navigate(`${base}/escalated/${id}`, { state: { from: backSearch } });

  // Row tools (components/ListTools): the same as the Inbox.
  const byId = new Map(conversations.map((c) => [c.id, c]));
  const ra = useRequestActions(data?.team ?? [], { onChanged: () => bulk.clear(), onSolved: () => bulk.clear() });
  const bulk = useBulk(view === "table" ? rows.map((r) => r.conversation) : []);
  const [previewId, setPreviewId] = useState<ID | null>(null);
  const previewRow = view === "table" ? allRows.find((r) => r.id === previewId) : undefined;
  useListKeys({ byId, ra, open, preview: previewRow ? previewId : null, setPreview: setPreviewId, bulk });

  return (
    <main className={`${s.inbox} ${s.listPage}`} {...entrance.attrs}>
      <header className={s.header}>
        <div className={`${s.titleBlock} enter-title`}>
          <h1>Escalated</h1>
          <p className={s.subtitle}>
            {data && `${allOpen} open ${allOpen === 1 ? "request" : "requests"} · `}{todayLabel()}
          </p>
        </div>
        {data && (
          <div className={`${s.filters} enter-filters`}>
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
          className="enter-cards"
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
              // Assigned to you: since the oldest of yours reached Ecomdy.
              : sinceNote(dropdownRows.filter((r) => isIn(r, "mine")).flatMap((r) => (r.conversation.escalation ? [r.conversation.escalation.at] : [])), now),
          }))}
        />
      )}

      <div className={`${s.tabsRow} enter-tabs`}>
        <div ref={tabsRef} className={`${s.tabs} motion-tabs`} role="tablist" aria-label="Escalated requests">
          {escTabs.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => { tabRefs.current[t.id] = el; }}
              type="button"
              role="tab"
              id={`esc-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="escalated-panel"
              tabIndex={tab === t.id ? 0 : -1}
              className={s.tab}
              onClick={() => pickTab(t.id)}
              onKeyDown={(ev) => onTabKey(ev, i)}
            >
              {t.label}
              {data && <CountBadge n={tabCounts[t.id]} className={s.count} />}
            </button>
          ))}
        </div>
        <ViewSwitch view={view} onChange={setView} />
      </div>

      <section key={tab} id="escalated-panel" role="tabpanel" aria-labelledby={`esc-tab-${tab}`} className={`${s.panel} motion-fade`}>
        {data && chip.item && <StatChip id={chip.item} leaving={chip.leaving} onClear={() => setParam("stat", "")} />}

        {state.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load escalated requests. {state.message}</p>
            <Button variant="secondary" onClick={reload}>Retry</Button>
          </div>
        )}

        {state.kind === "loading" && <LoadingTable />}

        {data && view === "split" && (
          <div className="enter-list" style={{ minWidth: 0 }}>
          <SplitView
            rows={rows}
            team={data.team}
            now={now}
            hrefFor={(id) => `${base}/escalated/${id}`}
            backSearch={backSearch}
            whyText={(r) => whyLabel[whyEscalated(r.conversation)]}
            metaAfter={(r) => <UrgencyPill urgency={r.urgency} dot />}
            notify={(text) => { setNoticeError(null); setNotice(text); }}
            onRowMenu={(c, at) => ra.rowMenu(c, at, { open: () => open(c.id) })}
            empty={emptyNode}
          />
          </div>
        )}

        {data && view === "table" && rows.length === 0 && <div className={`${s.empty} ${listMorphClass} enter-list`}>{emptyNode}</div>}

        {data && view === "table" && rows.length > 0 && (
          // listMorphClass: this card morphs into Split's left column (and back) when the view changes.
          <div className={`admin-table-card ${s.card} ${listMorphClass}`}>
            <div className="admin-table-scroll">
            <table className={`admin-table ${s.table} ${e.table}`} data-selecting={bulk.picked.length ? "" : undefined}>
              <caption className="sr-only">Escalated partner requests. Sorted by urgency, oldest first in each group.</caption>
              <Head bulk={bulk} />
              <tbody key={params.toString()} className={`enter-rows ${listFade}`}>
                {rows.map((r) => (
                  <Row key={r.id} row={r} ra={ra} bulk={bulk} previewed={r.id === previewId}
                    onPreview={() => setPreviewId(r.id)} onGo={() => open(r.id)} now={now} base={base} backSearch={backSearch}
                    onOpen={(ev) => openRow(ev, r.id)} />
                ))}
              </tbody>
            </table>
            </div>
            <footer className={`admin-table-footer ${s.footer}`}>
              <span>{tab === "solved" ? "Newest solved first" : "Very late first · then by urgency · Oldest first in each group"}</span>
              <span aria-live="polite">Showing {rows.length} of {tabCounts[tab]}</span>
            </footer>
          </div>
        )}

        <p className="admin-table-note">
          <LockIcon /> You only see partner requests that were escalated. Partners' other requests stay private.
        </p>
      </section>

      <BulkBar bulk={bulk} ra={ra} />
      {data && previewRow && (
        <PreviewPanel c={previewRow.conversation} row={previewRow} team={data.team} ra={ra} from={backSearch}
          href={`${base}/escalated/${previewRow.id}`} onClose={() => setPreviewId(null)} />
      )}
      {ra.ui}
    </main>
  );
}

function Head({ bulk }: { bulk?: Bulk }) {
  return (
    <thead>
      <tr>
        <CheckHead bulk={bulk} />
        <th scope="col">Urgency</th>
        <th scope="col">Request</th>
        <th scope="col">Reply due <span className="admin-table-unit">(working time)</span></th>
        <th scope="col">Customer email</th>
        <th scope="col">Why escalated</th>
        <th scope="col">Owner</th>
        <th scope="col">Partner</th>
        <th scope="col">Product</th>
        <th scope="col" className="admin-table-chevron"><span className="sr-only">Actions</span></th>
      </tr>
    </thead>
  );
}

function Row({ row, ra, bulk, previewed, onPreview, onGo, now, base, backSearch, onOpen }: {
  ra: RequestActions; bulk: Bulk; previewed: boolean; onPreview: () => void; onGo: () => void;
  row: EscalatedRow; now: Date; base: string; backSearch: string;
  onOpen: (ev: MouseEvent<HTMLTableRowElement>) => void;
}) {
  const c = row.conversation;
  return (
    <tr className={["admin-table-row", s.row, row.done && s.solvedRow].filter(Boolean).join(" ")} onClick={onOpen}
      data-on={previewed || bulk.has(c.id) ? "" : undefined} {...rowProps(c, ra, { open: onGo, preview: onPreview })}>
      <CheckCell c={c} bulk={bulk} />
      {/* Urgency first, the same column as the Inbox (dot + word). */}
      <td className={s.urgencyCell}><UrgencyPick c={c} row={row} ra={ra} /></td>
      <RequestCell to={`${base}/escalated/${row.id}`} from={backSearch} title={row.title}
        meta={<span className={s.metaLine}>#{row.id}</span>} />
      {/* One line, the same cell as the Inbox. Solved rows: "Solved". */}
      {row.done ? <DueCell text="Solved" /> : <DueCell row={row} now={now} />}
      <EmailCell email={row.email} verified={row.emailVerified} />
      <td><WhyText c={row.conversation} /></td>
      {/* Auto-assigned to Ecomdy staff when it arrives ("Auto"), or reassigned by the team leader. */}
      <td><OwnerName row={row} /></td>
      <td data-cut>{row.partnerName}</td>
      <td data-cut>{row.productName}</td>
      <RowActions c={c} ra={ra} onOpen={onGo} onPreview={onPreview} />
    </tr>
  );
}

function LoadingTable() {
  return (
    <div className={`admin-table-card ${s.card}`}>
      <div className="admin-table-scroll">
      <table className={`admin-table ${s.table} ${e.table}`} aria-busy="true">
        <caption className="sr-only">Loading escalated requests…</caption>
        <Head />
        <tbody aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: 10 }, (_, j) => (
                <td key={j}><span className={s.bar} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <span className="sr-only" role="status">Loading escalated requests…</span>
    </div>
  );
}
