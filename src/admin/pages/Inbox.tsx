import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import { api } from "../lib/adminApi";
import type { Agent, Appeal, Conversation, ID, Partner, Product } from "@shared/types";
import { CountBadge } from "../components/CountBadge";
import { Dropdown } from "../components/Dropdown";
import { EmailCell, KnowledgeDot, KnowledgeLegend, RequestCell } from "../components/ListCells";
import { StatCards, StatCardsLoading, StatChip } from "../components/StatCards";
import { SplitView, ViewSwitch, listMorphClass, useListView, type SplitRow } from "../components/SplitView";
import { BulkBar, CheckCell, CheckHead, RowActions, UrgencyPick, inControl, rowProps, useBulk, useListKeys, type Bulk } from "../components/ListTools";
import { EscalationTag, WithEcomdyTag } from "../components/Escalation";
import { LateReminder } from "../components/LateReminder";
import { OwnerName } from "../components/OwnerName";
import { PreviewPanel } from "../components/PreviewPanel";
import { useRequestActions, type RequestActions } from "../components/RequestActions";
import { StatusPill } from "../components/StatusPill";
import { BASE_PATH, isPartner, me } from "../lib/me";
import { getRequestInfo } from "../lib/requestInfo";
import { UrgencyPill } from "../components/UrgencyPill";
import { DueCell } from "../components/DueCell";
import { withAway } from "../lib/presence";
import { isActiveMember } from "../lib/settings";
import { appealsFor, assignOwners, useRequestsVersion, withLocal } from "../lib/store";
import {
  WEBSITE_PRODUCT, combinedTabs, escalationNote, inInbox, isEscalated, inTab, isShown, isShownProduct, isSortId, isTabId, requestPath, sectionOf, sortRows, sorts, statusLabel, statusOrder,
  tabs as inboxTabs, toRows, type InboxRow, type SortId, type TabId,
} from "../lib/requests";
import { todayLabel } from "../lib/time";
import {
  inStat, isStatId, lastWeekNote, solvedTimes, statLabel, type StatId,
} from "../lib/stats";
import { useEntrance, usePresent, useSwapFade, useTabIndicator } from "../lib/motion";
import { useToast } from "../components/Toasts";
import s from "./Inbox.module.css";

/**
 * A2 · Inbox. Every request the chatbot couldn't solve lands here. A partner sees its own company's. Ecomdy sees its own
 * customers' and the ones partners escalated ("Escalated" label + the partner's note; the Partner filter tells them apart). Appeals have their own page.
 * Tabs are the work queues: Mine (the default), Waiting, Escalated, All. No Unassigned tab:
 * every request gets an owner from the start (auto-assign, lib/owners).
 * 4 number cards above the tabs (not on All requests), the Overview's rules (lib/stats): each counts rows of the All tab, with
 * the dropdown filters, and leaves out what Ecomdy is handling for a partner. A click shows exactly those rows; again clears it.
 * Rows are sorted by urgency (Urgent → Normal → Low), oldest first in each group, Solved at the bottom; anything
 * more than 1 working day late ("Very late" badge) sorts above all of them. No row tint; only Urgent requests show a red "Late by".
 * Everything lives in the address (?tab=mine&partner=…&product=…&status=…&owner=…&sort=…&page=2),
 * so Back from a request keeps it.
 */

const PAGE_SIZE = 10;

interface Loaded {
  conversations: Conversation[];
  team: Agent[];
  products: Product[];
  partners: Partner[];
  /** So decided appeals show "Account unblocked" / "Account stays blocked". */
  appeals: Map<ID, Appeal>;
}

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Loaded };

type ParamKey = "tab" | "partner" | "product" | "status" | "owner" | "sort" | "page" | "stat";

/** The number cards = filters from ?stat= (the Overview's cards link to All requests with one): urgency, not time. */
const INBOX_STATS: StatId[] = ["urgent", "waiting", "mine", "solved"];

/** The Partner filter (same as Appeals): "own" = Ecomdy's own customers, otherwise a partner id. */
const OWN = "own";

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/** The chatbot knowledge dot: true when the chatbot has an answer (lib/requestInfo). Unknown (e.g. a new request) = no. */
const hasAnswer = (id: ID) => getRequestInfo(id)?.chatbotCanAnswer ?? false;

/**
 * `combined` (/admin/app/requests): "All requests", the Inbox and Appeals in one list, opened from the
 * Overview, whose numbers count both. Each row says which list it's in and opens there.
 */
export function Inbox({ combined = false }: { combined?: boolean }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  useToast(notice, (n) => ({ kind: n.kind, content: n.text })); // components/Toasts: 4s, pause on hover, × to close

  const statParam = params.get("stat");
  const stat: StatId | null = isStatId(statParam, INBOX_STATS) ? statParam : null;
  const tabs = combined ? combinedTabs : inboxTabs;
  const tab: TabId = combined ? (stat === "solved" || (!stat && params.get("tab") === "solved") ? "solved" : "open")
    : isTabId(params.get("tab")) ? (params.get("tab") as TabId) : stat ? "all" : "mine"; // a card counts every tab's rows
  // Sliding underline (counts change tab widths, so re-measure when the data or filters change).
  const tabsRef = useTabIndicator(tab, state, params.toString());
  const sortParam = params.get("sort");
  const sort: SortId = isSortId(sortParam) ? sortParam : "urgency";
  const statusParam = params.get("status") ?? "";
  const ownerParam = params.get("owner") ?? "";
  const productParam = params.get("product") ?? "";
  const partnerParam = params.get("partner") ?? "";
  const chip = usePresent(stat); // the "Showing: … ✕" chip fades out when cleared
  const [view, setView] = useListView(); // Table (default) or Split, remembered for this browser
  // Entrance on first load (lib/motion); later tab / filter / sort / search changes only crossfade the list.
  const entrance = useEntrance(state.kind !== "loading", { cards: combined ? 0 : 4, tabs: true });
  const listFade = useSwapFade(params.toString());

  const load = useCallback(async (): Promise<State> => {
    try {
      await assignOwners(); // every request has an owner before the list is shown
      const [conversations, team, products, partners] = await Promise.all([
        api.listConversations(me),
        api.listTeam(me),
        api.listProducts(),
        api.listPartners(),
      ]);
      const appeals = await appealsFor(conversations);
      return { kind: "ready", data: { conversations, team, products, partners, appeals } };
    } catch (e) {
      return { kind: "error", message: errorText(e) };
    }
  }, []);

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    load().then(setState);
  }, [load]);

  // Load, and re-read quietly whenever a request changes (lib/store), so the Inbox always agrees with Request detail.
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    load().then((next) => {
      if (!live) return;
      // A failed quiet refresh keeps what's on screen.
      setState((prev) => (next.kind === "error" && prev.kind === "ready" ? prev : next));
    });
    return () => { live = false; };
  }, [load, version]);

  /** Change one part of the address. Any change other than the page goes back to page 1. */
  function setParam(key: ParamKey, value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: true });
    setNotice(null);
  }

  /** All requests: switching tab drops a card filter that belongs to the other tab . */
  function pickTab(id: TabId) {
    if (!combined) { setParam("tab", id); return; }
    const next = new URLSearchParams(params);
    if (id === "solved") next.set("tab", id); else next.delete("tab");
    if (stat && (stat === "solved") !== (id === "solved")) next.delete("stat");
    next.delete("page");
    setParams(next, { replace: true });
    setNotice(null);
  }

  /** A number card: show its rows, in All so none hide behind another tab. The same card again clears it and goes back to the tab from before. */
  const tabBefore = useRef<TabId>("mine");
  function toggleStat(id: StatId | null) {
    const next = new URLSearchParams(params);
    if (id && id !== stat) {
      if (!stat) tabBefore.current = tab;
      next.set("stat", id);
      next.set("tab", "all");
    } else {
      next.delete("stat");
      if (!combined && tab === "all") next.set("tab", tabBefore.current);
    }
    next.delete("page");
    setParams(next, { replace: true });
    setNotice(null);
  }

  function clearFilters() {
    const next = new URLSearchParams(params);
    ["partner", "product", "status", "owner", "page", "stat"].forEach((k) => next.delete(k));
    setParams(next, { replace: true });
  }


  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length];
    pickTab(next.id);
    tabRefs.current[next.id]?.focus();
  }

  function openRow(e: MouseEvent<HTMLTableRowElement>, id: ID) {
    // Links and buttons inside the row do their own thing.
    if (!inControl(e)) open(id);
  }
  const hrefFor = (id: ID) => { const c = byId.get(id); return c ? requestPath(c) : `${BASE_PATH}/requests/${id}`; };
  const open = (id: ID) => navigate(hrefFor(id), { state: { from: backSearch } });

  // ---------- Derived data (only when loaded) ----------
  const data = state.kind === "ready" ? state.data : null;
  const conversations = data ? data.conversations.map(withLocal) : [];
  const byId = new Map(conversations.map((c) => [c.id, c]));
  const allRows = data ? toRows(conversations, data, combined ? isShown : inInbox) : [];
  // The products in the list. Two of them can be called "Billing", so a partner's product says whose it is.
  const shownProducts = !data ? [] : [...data.products, WEBSITE_PRODUCT]
    .filter((p) => isShownProduct(p) && allRows.some((r) => r.productKey === p.id))
    .map((p) => {
      const partner = data.products.filter((x) => x.name === p.name).length > 1 && data.partners.find((x) => x.productIds.includes(p.id));
      return partner ? { ...p, name: `${p.name} · ${partner.name}` } : p;
    });
  // Partner filter: only the places the requests in this list come from.
  const partnerKeyOf = (r: InboxRow) => byId.get(r.id)?.partnerId ?? OWN;
  const partnerNameOf = (r: InboxRow) => isPartner() ? undefined : data?.partners.find((p) => p.id === partnerKeyOf(r))?.name;
  const partnerOptions = !data ? [] : [{ value: OWN, label: "Ecomdy customers" }, ...data.partners.map((p) => ({ value: p.id, label: p.name }))]
    .filter((o) => allRows.some((r) => partnerKeyOf(r) === o.value));
  const partner = partnerOptions.some((o) => o.value === partnerParam) ? partnerParam : "";
  const productId = shownProducts.some((p) => p.id === productParam) ? productParam : "";
  const statuses = combined ? [...statusOrder(), "blocked" as const] : statusOrder();
  const status = statuses.some((st) => st === statusParam) ? statusParam : "";
  // Invited (not joined yet) and removed teammates can't own requests, so they aren't owner choices.
  const others = data ? data.team.filter((a) => a.id !== me.agentId && isActiveMember(a)) : [];
  const ownerOptions = [
    { value: "", label: "Anyone" },
    // "· Away" next to anyone who's Away (user menu): no new requests go to them.
    { value: me.agentId, label: withAway(`${data?.team.find((a) => a.id === me.agentId)?.firstName ?? "Me"} (you)`, me.agentId) },
    ...others.map((a) => ({ value: a.id, label: withAway(a.firstName, a.id) })),
  ];
  const owner = ownerOptions.some((o) => o.value === ownerParam) ? ownerParam : "";
  const filtersOn = Boolean(partner || productId || status || owner || stat);

  const solved = data ? solvedTimes(conversations, data.appeals) : new Map<ID, Date | null>();
  const now = new Date();
  // Request detail's "← Inbox" comes back to this same tab and filters.
  // (All requests has no list of its own on Request detail, so it gives its whole address.)
  const backSearch = `${combined ? `${BASE_PATH}/requests` : ""}${params.toString() ? `?${params}` : ""}`;
  // Counts on the tabs follow the same filters as the table, so they always match the rows.
  const dropdownFiltered = allRows.filter((r) =>
    (!partner || partnerKeyOf(r) === partner) &&
    (!productId || r.productKey === productId) &&
    (!status || r.status === status) &&
    (!owner || r.ownerId === owner),
  );
  // The cards count the rows the dropdowns leave. The picked one (?stat=…, also the "Showing: …" chip) then narrows the table and tab counts too.
  const statRows = (id: StatId) => dropdownFiltered.filter((r) => inStat(r, id, solved.get(r.id) ?? null, now));
  const filtered = stat ? statRows(stat) : dropdownFiltered;
  const counts = Object.fromEntries(tabs.map((t) => [t.id, filtered.filter((r) => inTab(r, t.id, me.agentId)).length])) as Record<TabId, number>;
  const rows = sortRows(filtered.filter((r) => inTab(r, tab, me.agentId)), sort);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Number(params.get("page")) || 1));
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const currentTab = tabs.find((t) => t.id === tab)!;
  // Header line: everything still open in this Inbox (not affected by filters), like the sidebar count.
  const openCount = allRows.filter((r) => !r.done).length;
  const sortNote = sorts.find((x) => x.id === sort)!.note;
  // Split view: every row of the tab (no pages; the list scrolls), each with its request for the preview.
  // Row tools (components/ListTools): pickers, right-click menu, ticks + bulk bar, side preview, keyboard extras.
  const ra = useRequestActions(data?.team ?? [], { onChanged: () => bulk.clear(), onSolved: () => bulk.clear() });
  const bulk = useBulk(view === "table" ? pageRows.map((r) => byId.get(r.id)!) : []);
  const [previewId, setPreviewId] = useState<ID | null>(null);
  const previewRow = view === "table" ? allRows.find((r) => r.id === previewId) : undefined;
  useListKeys({ byId, ra, open, preview: previewRow ? previewId : null, setPreview: setPreviewId, bulk });
  const splitRows: SplitRow[] = view === "split" ? rows.map((r) => ({ ...r, conversation: byId.get(r.id)!, partnerName: partnerNameOf(r) })) : [];
  const emptyNode = (
    <>
      <p>{filtersOn ? "No requests match these filters." : currentTab.empty}</p>
      {filtersOn && <Button variant="link" onClick={clearFilters}>Clear filters</Button>}
    </>
  );

  return (
    <main className={`${s.inbox} ${s.listPage}`} {...entrance.attrs}>
      <header className={`${s.header} ${s.filtersBelow}`}>
        <div className={`${s.titleBlock} enter-title`}>
          <h1>{combined ? "All requests" : isPartner() ? "Inbox" : "Ecomdy Inbox"}</h1>
          <p className={s.subtitle}>
            {data && `${openCount} open ${openCount === 1 ? "request" : "requests"} · `}{todayLabel()}
          </p>
        </div>
        {data && (
          <div className={`${s.filters} enter-filters`}>
            {!isPartner() && <Dropdown chip label="Partner" value={partner} onChange={(v) => setParam("partner", v)}
              options={[{ value: "", label: "All partners" }, ...partnerOptions]} />}
            <Dropdown chip label="Product" value={productId} onChange={(v) => setParam("product", v)}
              options={[{ value: "", label: "All products" }, ...shownProducts.map((p) => ({ value: p.id, label: p.name }))]} />
            <Dropdown chip label="Status" value={status} onChange={(v) => setParam("status", v)}
              options={[{ value: "", label: "All statuses" }, ...statuses.map((st) => ({ value: st, label: statusLabel[st] }))]} />
            <Dropdown chip label="Owner" value={owner} onChange={(v) => setParam("owner", v)} options={ownerOptions} />
            <Dropdown chip label="Sort" value={sort} onChange={(v) => setParam("sort", v === "urgency" ? null : v)}
              options={sorts.map((x) => ({ value: x.id, label: x.label }))} />
          </div>
        )}
      </header>

      {!combined && state.kind === "loading" && <StatCardsLoading compact labels={INBOX_STATS.map((id) => statLabel[id])} />}
      {!combined && data && (
        <StatCards
          compact
          className="enter-cards"
          active={stat}
          onToggle={toggleStat}
          cards={[
            { id: "urgent", label: statLabel.urgent, value: statRows("urgent").length, note: "Reply to these first" },
            { id: "waiting", label: statLabel.waiting, value: statRows("waiting").length, note: "Paused until they reply" },
            { id: "mine", label: statLabel.mine, value: statRows("mine").length, note: `${statRows("mine").filter((r) => r.urgency === "urgent").length} urgent` },
            { id: "solved", label: statLabel.solved, value: statRows("solved").length, note: lastWeekNote(dropdownFiltered, solved, now) },
          ]}
        />
      )}

      <LateReminder rows={allRows} slim />

      <div className={`${s.tabsRow} enter-tabs`}>
      <div ref={tabsRef} className={`${s.tabs} motion-tabs`} role="tablist" aria-label="Request queues">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { tabRefs.current[t.id] = el; }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="inbox-panel"
            tabIndex={tab === t.id ? 0 : -1}
            className={s.tab}
            onClick={() => pickTab(t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {t.label}
            {data && <CountBadge n={counts[t.id]} className={`${s.count} ${t.id === "escalated" && !isPartner() ? s.escalatedCount : ""}`} />}
          </button>
        ))}
      </div>
      <ViewSwitch view={view} onChange={setView} />
      </div>

      {/* key: the content fades in when the tab changes. */}
      <section key={tab} id="inbox-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={`${s.panel} motion-fade`}>
        {data && chip.item && <StatChip id={chip.item} leaving={chip.leaving} onClear={() => toggleStat(null)} />}

        {state.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load requests. {state.message}</p>
            <Button variant="secondary" onClick={reload}>Retry</Button>
          </div>
        )}

        {state.kind === "loading" && <LoadingTable />}

        {data && view === "split" && (
          <div className="enter-list" style={{ minWidth: 0 }}>
          <SplitView
            rows={splitRows}
            team={data.team}
            appeals={data.appeals}
            now={now}
            hrefFor={hrefFor}
            backSearch={backSearch}
            notify={(text) => setNotice({ kind: "ok", text })}
            onRowMenu={(c, at) => ra.rowMenu(c, at, { open: () => open(c.id) })}
            empty={emptyNode}
            titleDot={combined ? undefined : (r) => <KnowledgeDot yes={hasAnswer(r.id)} />}
            metaAfter={(r) => <>{combined && withEcomdy(r) ? <WithEcomdyTag /> : <EscalationTag c={r.conversation} />}{combined && <ListTag c={r.conversation} />}<UrgencyPill urgency={r.urgency} dot /></>}
          />
          </div>
        )}

        {data && view === "table" && rows.length === 0 && <div className={`${s.empty} ${listMorphClass} enter-list`}>{emptyNode}</div>}

        {data && view === "table" && rows.length > 0 && (
          // listMorphClass: this card morphs into Split's left column (and back) when the view changes.
          <div className={`admin-table-card ${s.card} ${listMorphClass}`}>
            <div className="admin-table-scroll">
            <table className={`admin-table ${s.table} ${s.withUrgency}`} data-selecting={bulk.picked.length ? "" : undefined}>
              <caption className="sr-only">{currentTab.label} requests. {sortNote}.</caption>
              <Head bulk={bulk} />
              {/* Rows come in one by one on first load; after that a change of tab / filter / page crossfades. */}
              <tbody key={params.toString()} className={`enter-rows ${listFade}`}>
                {pageRows.map((r) => (
                  <Row
                    key={r.id}
                    row={r}
                    c={byId.get(r.id)!}
                    ra={ra}
                    bulk={bulk}
                    previewed={r.id === previewId}
                    onPreview={() => setPreviewId(r.id)}
                    onGo={() => open(r.id)}
                    now={now}
                    backSearch={backSearch}
                    href={hrefFor(r.id)}
                    combined={combined}
                    partnerName={partnerNameOf(r)}
                    onOpen={(e) => openRow(e, r.id)}
                  />
                ))}
              </tbody>
            </table>
            </div>
            <footer className={`admin-table-footer ${s.footer}`}>
              <span>{sortNote}</span>
              <div className={s.footerRight}>
                <span aria-live="polite">Showing {pageRows.length} of {rows.length}</span>
                {/* Previous / Next only when there's more than one page. */}
                {pageCount > 1 && (
                  <nav className={s.pager} aria-label="Pages">
                    <Button variant="secondary" className={s.small} disabled={page <= 1} onClick={() => setParam("page", String(page - 1))}>
                      Previous
                    </Button>
                    <Button variant="secondary" className={s.small} disabled={page >= pageCount} onClick={() => setParam("page", String(page + 1))}>
                      Next
                    </Button>
                  </nav>
                )}
              </div>
            </footer>
          </div>
        )}

        {/* What the dot before each title means (Table and Split). */}
        {data && rows.length > 0 && !combined && <KnowledgeLegend />}

      </section>

      <BulkBar bulk={bulk} ra={ra} />
      {data && previewRow && (
        <PreviewPanel c={byId.get(previewRow.id)!} row={previewRow} team={data.team} ra={ra} from={backSearch}
          href={hrefFor(previewRow.id)} onClose={() => setPreviewId(null)} />
      )}
      {ra.ui}
    </main>
  );
}

/** A partner's open request or appeal that Ecomdy is handling. */
const withEcomdy = (r: InboxRow) => isPartner() && r.readOnly && !r.done;

/** All requests: which list the row is in. */
const LIST_NAME = { inbox: "Inbox", appeals: "Appeal" };
const ListTag = ({ c }: { c: Conversation }) => <span className={s.listTag} data-list-tag>{LIST_NAME[sectionOf(c)]}</span>;

function Head({ bulk }: { bulk?: Bulk }) {
  return (
    <thead>
      <tr>
        <CheckHead bulk={bulk} />
        <th scope="col">Urgency</th>
        <th scope="col">Request</th>
        <th scope="col">Reply due <span className="admin-table-unit">(working time)</span></th>
        <th scope="col">Customer email</th>
        <th scope="col">Status</th>
        <th scope="col">Owner</th>
        <th scope="col">Product</th>
        <th scope="col" className="admin-table-chevron"><span className="sr-only">Actions</span></th>
      </tr>
    </thead>
  );
}

function Row({ row, c, ra, bulk, previewed, onPreview, onGo, now, backSearch, href, combined, partnerName, onOpen }: {
  row: InboxRow; c: Conversation; ra: RequestActions; bulk: Bulk; previewed: boolean; onPreview: () => void; onGo: () => void;
  now: Date; backSearch: string; href: string; combined: boolean; partnerName?: string; onOpen: (e: MouseEvent<HTMLTableRowElement>) => void;
}) {
  // Escalated to Ecomdy: the label and the partner's note get a line of their own.
  const withNote = !isPartner() && isEscalated(c);
  return (
    <tr className={["admin-table-row", s.row, row.status === "solved" && s.solvedRow].filter(Boolean).join(" ")} onClick={onOpen}
      data-on={previewed || bulk.has(c.id) ? "" : undefined} {...rowProps(c, ra, { open: onGo, preview: onPreview })}>
      <CheckCell c={c} bulk={bulk} />
      {/* Urgency first: the list is sorted by it. The Urgency rules board's dot + word, not a pill. */}
      <td className={s.urgencyCell}><UrgencyPick c={c} row={row} ra={ra} /></td>
      {/* Short title (falls back to the customer's first message), cut to one line. */}
      <RequestCell to={href} from={backSearch} title={row.title} meta={<span className={s.metaLine}><span className={s.metaText}>#{row.id}{partnerName && ` · ${partnerName}`}</span>{combined && withEcomdy(row) ? <WithEcomdyTag /> : !withNote && <EscalationTag c={c} />}{combined && <ListTag c={c} />}</span>}
        note={withNote ? <><EscalationTag c={c} />{!c.appealId && <> {escalationNote(c)}</>}</> : undefined}
        dot={combined ? undefined : <KnowledgeDot yes={hasAnswer(row.id)} focusable />} />
      {/* One line: "Late · 5h" bold red, "Very late · 13 days" red badge, grey otherwise; full text on hover. */}
      <DueCell row={row} now={now} />
      <EmailCell email={row.email} verified={row.emailVerified} />
      <td><StatusPill status={row.status} note={row.accountNote} /></td>
      {/* Every request has an owner from the start (auto-assign); "Auto" when the rule picked them. */}
      <td><OwnerName row={row} /></td>
      <td data-cut>{row.productName}</td>
      <RowActions c={c} ra={ra} onOpen={onGo} onPreview={onPreview} />
    </tr>
  );
}

function LoadingTable() {
  return (
    <div className={`admin-table-card ${s.card}`}>
      <div className="admin-table-scroll">
      <table className={`admin-table ${s.table} ${s.withUrgency}`} aria-busy="true">
        <caption className="sr-only">Loading requests…</caption>
        <Head />
        <tbody aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: 9 }, (_, j) => (
                <td key={j}><span className={s.bar} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <span className="sr-only" role="status">Loading requests…</span>
    </div>
  );
}
