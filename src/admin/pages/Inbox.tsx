import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import { api } from "@shared/api";
import type { Agent, Appeal, Conversation, ID, Product, ReplyTimeTarget } from "@shared/types";
import { Dropdown } from "../components/Dropdown";
import { EmailCell, KnowledgeDot, KnowledgeLegend, LockIcon, RequestCell } from "../components/ListCells";
import { StatCards, StatCardsLoading, StatChip } from "../components/StatCards";
import { SplitView, ViewSwitch, listMorphClass, useListView, type SplitRow } from "../components/SplitView";
import { StatusPill } from "../components/StatusPill";
import { basePath, me } from "../lib/me";
import { getRequestInfo } from "../lib/requestInfo";
import { listRules, scopeOfViewer } from "../lib/urgencyRules";
import { UrgencyPill } from "../components/UrgencyPill";
import { withAway } from "../lib/presence";
import { isActiveMember } from "../lib/settings";
import { appealsFor, requests, runAutoEscalation, useRequestsVersion, withLocal } from "../lib/store";
import {
  ESCALATION_OWNER, WEBSITE_PRODUCT, inTab, isShownProduct, isSortId, isTabId, replyDueText, sortRows, sorts, statusLabel,
  statusesFor, tabsFor, toRows, type InboxRow, type SortId, type TabId,
} from "../lib/requests";
import { fullDateText, todayLabel } from "../lib/time";
import {
  avgFirstReply, inStat, isStatId, lastWeekNote, nextDueNote, oldestLateNote, solvedTimes, statLabel, targetNote, type StatId,
} from "../lib/stats";
import { useFlash, usePresent, useTabIndicator } from "../lib/motion";
import s from "./Inbox.module.css";

/**
 * A2 · Inbox (partner admin) and A7d · Ecomdy Inbox (Ecomdy staff): the same screen, each side's own data.
 * Every request the chatbot couldn't solve lands here.
 * Ecomdy sees only its own customers here (never a partner's request, not even in counts);
 * partner requests it handles go to Escalated and Appeals.
 * Tabs are the work queues; rows are sorted by urgency (Urgent → Normal → Low), oldest first in each group,
 * Solved at the bottom. Late rows stay red inside their group.
 * Everything lives in the address (?tab=mine&product=…&status=…&owner=…&sort=…&page=2&q=…),
 * so Back from a request keeps it. The search box is in the header bar (AdminLayout) and sets ?q=.
 */

const PAGE_SIZE = 10;

interface Loaded {
  conversations: Conversation[];
  team: Agent[];
  products: Product[];
  /** Products this side runs (the filter's options). Ecomdy: its own products + "Website". */
  myProductIds: ID[];
  targets: ReplyTimeTarget[];
  /** So decided appeals show "Account unblocked" / "Account stays blocked". */
  appeals: Map<ID, Appeal>;
}

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Loaded };

type ParamKey = "tab" | "product" | "status" | "owner" | "sort" | "page" | "stat";

/** Stat cards that filter the list (Avg first reply is info only). */
const INBOX_STATS: StatId[] = ["late", "today", "solved"];

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

function matchesSearch(row: InboxRow, q: string): boolean {
  const words = q.toLowerCase().replace(/#/g, "").split(/\s+/).filter(Boolean);
  const hay = `${row.id} ${row.title} ${row.email} ${row.productName}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** The chatbot knowledge dot: true when the chatbot has an answer (lib/requestInfo). Unknown (e.g. a new request) = no. */
const hasAnswer = (id: ID) => getRequestInfo(id)?.chatbotCanAnswer ?? false;

export function Inbox() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [assigning, setAssigning] = useState<ID | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [flashId, flash] = useFlash(); // the row just assigned
  const toast = usePresent(notice); // fades out for 150ms after it's cleared

  const tabs = tabsFor(me);
  const tab: TabId = isTabId(params.get("tab"), me) ? (params.get("tab") as TabId) : "unassigned";
  // Sliding underline (counts change tab widths, so re-measure when the data or filters change).
  const tabsRef = useTabIndicator(tab, state, params.toString());
  const isEcomdy = me.side === "ecomdy";
  const base = basePath();
  const sortParam = params.get("sort");
  const sort: SortId = isSortId(sortParam) ? sortParam : "urgency";
  const statusParam = params.get("status") ?? "";
  const ownerParam = params.get("owner") ?? "";
  const productParam = params.get("product") ?? "";
  const query = params.get("q") ?? "";
  const statParam = params.get("stat");
  const stat: StatId | null = isStatId(statParam, INBOX_STATS) ? statParam : null;
  const chip = usePresent(stat); // the "Showing: … ✕" chip fades out when cleared
  const [view, setView] = useListView(); // Table (default) or Split, remembered for this browser

  const load = useCallback(async (): Promise<State> => {
    try {
      await runAutoEscalation(); // late requests move to Ecomdy before the list is shown
      const [conversations, team, products, partners, targets] = await Promise.all([
        api.listConversations(me),
        api.listTeam(me),
        api.listProducts(),
        api.listPartners(),
        api.listReplyTimeTargets(me),
      ]);
      // Partner: the products it runs. Ecomdy: products no partner runs, plus requests from the website.
      const partnerId = me.side === "partner" ? me.partnerId : null;
      const myProductIds = partnerId
        ? partners.find((p) => p.id === partnerId)?.productIds ?? []
        : [...products.filter((p) => !partners.some((pt) => pt.productIds.includes(p.id))).map((p) => p.id), WEBSITE_PRODUCT.id];
      const appeals = await appealsFor(conversations);
      return { kind: "ready", data: { conversations, team, products, myProductIds, targets, appeals } };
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

  function clearFilters() {
    const next = new URLSearchParams(params);
    ["product", "status", "owner", "q", "page", "stat"].forEach((k) => next.delete(k));
    setParams(next, { replace: true });
  }

  /** A stat card: show only its rows (in All, so none hide behind another tab). Same card again clears it. */
  function toggleStat(id: StatId) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (stat === id) next.delete("stat");
    else { next.set("stat", id); next.set("tab", "all"); }
    setParams(next, { replace: true });
    setNotice(null);
  }

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length];
    setParam("tab", next.id);
    tabRefs.current[next.id]?.focus();
  }

  /** Split view's toast is the plain "Assigned to you." (the row stays selected in its place). */
  async function assignToMe(id: ID, okText = `Request #${id} is now yours. Find it in Mine.`) {
    setAssigning(id);
    setNotice(null);
    try {
      const updated = await requests.assignToMe(id);
      setState((st) =>
        st.kind === "ready"
          ? { ...st, data: { ...st.data, conversations: st.data.conversations.map((c) => (c.id === id ? updated : c)) } }
          : st,
      );
      setNotice({ kind: "ok", text: okText });
      flash(id);
    } catch (e) {
      setNotice({ kind: "error", text: errorText(e) });
    } finally {
      setAssigning(null);
    }
  }

  function openRow(e: MouseEvent<HTMLTableRowElement>, id: ID) {
    // Links and buttons inside the row do their own thing.
    if ((e.target as HTMLElement).closest("a, button")) return;
    navigate(`${base}/requests/${id}`, { state: { from: backSearch } });
  }

  // ---------- Derived data (only when loaded) ----------
  const data = state.kind === "ready" ? state.data : null;
  const shownProducts = data ? [...data.products, WEBSITE_PRODUCT].filter((p) => data.myProductIds.includes(p.id) && isShownProduct(p)) : [];
  const productId = shownProducts.some((p) => p.id === productParam) ? productParam : "";
  const statuses = statusesFor(me);
  const status = statuses.some((st) => st === statusParam) ? statusParam : "";
  // Invited (not joined yet) and removed teammates can't own requests, so they aren't owner choices.
  const others = data ? data.team.filter((a) => a.id !== me.agentId && isActiveMember(a)) : [];
  const ownerOptions = [
    { value: "", label: "Anyone" },
    // "· Away" next to anyone who's Away (user menu): no new requests go to them.
    { value: me.agentId, label: withAway(`${data?.team.find((a) => a.id === me.agentId)?.firstName ?? "Me"} (you)`, me.agentId) },
    ...others.map((a) => ({ value: a.id, label: withAway(a.firstName, a.id) })),
    { value: "none", label: "Unassigned" },
    // Ecomdy's Inbox has no "Ecomdy team" owner: that's everyone here.
    ...(isEcomdy ? [] : [{ value: "escalation", label: ESCALATION_OWNER }]),
  ];
  const owner = ownerOptions.some((o) => o.value === ownerParam) ? ownerParam : "";
  const filtersOn = Boolean(productId || status || owner || query || stat);

  const conversations = data ? data.conversations.map(withLocal) : [];
  const allRows = data ? toRows(me, conversations, data) : [];
  const solved = data ? solvedTimes(conversations, data.appeals) : new Map<ID, Date | null>();
  const now = new Date();
  // Request detail's "← Inbox" comes back to this same tab and filters.
  const backSearch = params.toString() ? `?${params}` : "";
  // Counts on the tabs follow the same filters as the table, so they always match the rows.
  const dropdownFiltered = allRows.filter((r) =>
    (!productId || r.productKey === productId) &&
    (!status || r.status === status) &&
    (!owner || r.ownerKey === owner) &&
    (!query || matchesSearch(r, query)),
  );
  // Stat cards count the rows the dropdowns and search leave; a clicked card then narrows the table and tab counts too.
  const statCount = (id: StatId) => dropdownFiltered.filter((r) => inStat(r, id, solved.get(r.id) ?? null, now)).length;
  const shownIds = new Set(dropdownFiltered.map((r) => r.id));
  const filtered = stat ? dropdownFiltered.filter((r) => inStat(r, stat, solved.get(r.id) ?? null, now)) : dropdownFiltered;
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
  const byId = new Map(conversations.map((c) => [c.id, c]));
  const splitRows: SplitRow[] = view === "split" ? rows.map((r) => ({ ...r, conversation: byId.get(r.id)! })) : [];
  const emptyNode = (
    <>
      <p>{filtersOn ? "No requests match these filters." : currentTab.empty}</p>
      {filtersOn && <Button variant="link" onClick={clearFilters}>Clear filters</Button>}
    </>
  );

  return (
    <main className={`${s.inbox} ${s.listPage}`}>
      <header className={s.header}>
        <div className={s.titleBlock}>
          <h1>{isEcomdy ? "Ecomdy Inbox" : "Inbox"}</h1>
          <p className={s.subtitle}>
            {data && `${openCount} open ${openCount === 1 ? "request" : "requests"} · `}{todayLabel()}
          </p>
          {isEcomdy && (
            <p className={s.privacyLine}>
              <LockIcon />Partner requests only show here when they're escalated.
              <Link to={`${base}/escalated`} className={s.privacyLink}>Go to Escalated →</Link>
            </p>
          )}
        </div>
        {data && (
          <div className={s.filters}>
            <Dropdown chip label="Product" value={productId} onChange={(v) => setParam("product", v)}
              options={[{ value: "", label: "All products" }, ...shownProducts.map((p) => ({ value: p.id, label: p.name }))]} />
            <Dropdown chip label="Status" value={status} onChange={(v) => setParam("status", v)}
              options={[{ value: "", label: "All statuses" }, ...statuses.map((st) => ({ value: st, label: statusLabel[st] }))]} />
            <Dropdown chip label="Owner" value={owner} onChange={(v) => setParam("owner", v)} options={ownerOptions} />
            <Dropdown chip label="Sort" value={sort} onChange={(v) => setParam("sort", v === "urgency" ? null : v)}
              options={sorts.map((x) => ({ value: x.id, label: x.label }))} />
            <KnowledgeLegend />
          </div>
        )}
      </header>

      {state.kind === "loading" && <StatCardsLoading labels={[statLabel.late, statLabel.today, statLabel.solved, "Avg first reply"]} />}
      {data && (
        <StatCards
          active={stat}
          onToggle={toggleStat}
          cards={[
            // Notes use the same rows as the numbers (dropdowns and search applied).
            { id: "late", label: statLabel.late, value: statCount("late"), note: oldestLateNote(dropdownFiltered, now) },
            { id: "today", label: statLabel.today, value: statCount("today"), note: nextDueNote(dropdownFiltered, now) },
            { id: "solved", label: statLabel.solved, value: statCount("solved"), note: lastWeekNote(dropdownFiltered, solved, now) },
            { label: "Avg first reply", value: avgFirstReply(conversations.filter((c) => shownIds.has(c.id))), note: targetNote(listRules(scopeOfViewer(me)).map((r) => r.replyHours)) },
          ]}
        />
      )}

      <div className={s.tabsRow}>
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
            onClick={() => setParam("tab", t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {t.label}
            {data && <span className={s.count}>{counts[t.id]}</span>}
          </button>
        ))}
      </div>
      <ViewSwitch view={view} onChange={setView} />
      </div>

      {/* key: the content fades in when the tab changes. */}
      <section key={tab} id="inbox-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={`${s.panel} motion-fade`}>
        {data && chip.item && <StatChip id={chip.item} leaving={chip.leaving} onClear={() => setParam("stat", null)} />}
        {toast.item && (
          <p key={toast.item.text}
            className={`${toast.item.kind === "ok" ? s.noticeOk : s.noticeError} ${toast.leaving ? "motion-leave" : "motion-toast"}`}
            role={toast.leaving ? undefined : toast.item.kind === "ok" ? "status" : "alert"}>
            {toast.item.kind === "error" && "⚠ "}{toast.item.text}
          </p>
        )}

        {state.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load requests. {state.message}</p>
            <Button variant="secondary" onClick={reload}>Retry</Button>
          </div>
        )}

        {state.kind === "loading" && <LoadingTable />}

        {data && view === "split" && (
          <SplitView
            rows={splitRows}
            team={data.team}
            appeals={data.appeals}
            now={now}
            hrefFor={(id) => `${base}/requests/${id}`}
            backSearch={backSearch}
            canAssign={(r) => r.canAssign}
            assigningId={assigning}
            onAssign={(id) => assignToMe(id, "Assigned to you.")}
            notify={(text) => setNotice({ kind: "ok", text })}
            empty={emptyNode}
            titleDot={(r) => <KnowledgeDot yes={hasAnswer(r.id)} />}
            metaAfter={(r) => <UrgencyPill urgency={r.urgency} small />}
          />
        )}

        {data && view === "table" && rows.length === 0 && <div className={`${s.empty} ${listMorphClass}`}>{emptyNode}</div>}

        {data && view === "table" && rows.length > 0 && (
          // listMorphClass: this card morphs into Split's left column (and back) when the view changes.
          <div className={`${s.card} ${listMorphClass}`}>
            <table className={s.table}>
              <caption className="sr-only">{currentTab.label} requests. {sortNote}.</caption>
              <Head />
              <tbody>
                {pageRows.map((r) => (
                  <Row
                    key={r.id}
                    row={r}
                    now={now}
                    assigning={assigning === r.id}
                    backSearch={backSearch}
                    base={base}
                    onAssign={() => assignToMe(r.id)}
                    onOpen={(e) => openRow(e, r.id)}
                    flash={flashId === r.id}
                  />
                ))}
              </tbody>
            </table>
            <footer className={s.footer}>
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
      </section>
    </main>
  );
}

function Head() {
  return (
    <thead>
      <tr>
        <th scope="col">Request</th>
        <th scope="col">Customer email</th>
        <th scope="col">Product</th>
        <th scope="col">Status</th>
        <th scope="col">Owner</th>
        <th scope="col">Reply due</th>
      </tr>
    </thead>
  );
}

function Row({ row, now, assigning, backSearch, base, onAssign, onOpen, flash }: {
  flash: boolean;
  row: InboxRow; now: Date; assigning: boolean; backSearch: string; base: string; onAssign: () => void; onOpen: (e: MouseEvent<HTMLTableRowElement>) => void;
}) {
  const dueText = replyDueText(row, now);
  const owner = row.assigneeId === me.agentId && row.ownerLabel !== "—" ? `${row.ownerLabel} (you)` : row.ownerLabel;
  return (
    <tr className={[s.row, row.overdue && s.late, row.status === "solved" && s.solvedRow, flash && "motion-flash"].filter(Boolean).join(" ")} onClick={onOpen}>
      {/* Short title (falls back to the customer's first message), cut to one line. */}
      <RequestCell to={`${base}/requests/${row.id}`} from={backSearch} title={row.title} product={row.productName} meta={<span className={s.metaLine}>#{row.id}<UrgencyPill urgency={row.urgency} small /></span>}
        dot={<KnowledgeDot yes={hasAnswer(row.id)} focusable />} />
      <EmailCell email={row.email} verified={row.emailVerified} />
      <td>{row.productName}</td>
      <td><StatusPill status={row.status} note={row.accountNote} /></td>
      <td>
        {/* Nobody owns it: only the button (no "—" before it). */}
        {row.canAssign ? (
          <Button variant="secondary" className={s.small} loading={assigning} loadingLabel="Assigning…" onClick={onAssign}>
            Assign to me
          </Button>
        ) : (
          <span>
            {row.ownerLabel === ESCALATION_OWNER && <span className={s.lock}><LockIcon /> </span>}
            {owner}
            {row.ownerLabel === ESCALATION_OWNER && <span className="sr-only"> (handled by Ecomdy, view only)</span>}
          </span>
        )}
      </td>
      <td className={s.due} title={row.dueAt ? `Due ${fullDateText(row.dueAt)}` : undefined}>
        {row.overdue ? <strong className={s.lateText}>{dueText}<span className="sr-only"> (late)</span></strong> : dueText}
      </td>
    </tr>
  );
}

function LoadingTable() {
  return (
    <div className={s.card}>
      <table className={s.table} aria-busy="true">
        <caption className="sr-only">Loading requests…</caption>
        <Head />
        <tbody aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: 6 }, (_, j) => (
                <td key={j}><span className={s.bar} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr-only" role="status">Loading requests…</span>
    </div>
  );
}
