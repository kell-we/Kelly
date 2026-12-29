import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import { api } from "../lib/adminApi";
import type { AccountBlock, Agent, Appeal, Conversation, ID, Partner, Product } from "@shared/types";
import { CountBadge } from "../components/CountBadge";
import { Dropdown } from "../components/Dropdown";
import { EscalationTag } from "../components/Escalation";
import { LateReminder } from "../components/LateReminder";
import { EmailCell, LockIcon, RequestCell } from "../components/ListCells";
import { BASE_PATH, isPartner, me } from "../lib/me";
import { ECOMDY_TEAM, byReplyDue, isDecided, isAppeal, isShown, isShownProduct, toRow, type InboxRow } from "../lib/requests";
import { useRequestsVersion, withLocal } from "../lib/store";
import { dayText, dueDateText, fullDateText, todayLabel } from "../lib/time";
import { useEntrance, useSwapFade, useTabIndicator } from "../lib/motion";
import { DueCell, DueText } from "../components/DueCell";
import { RowActions, UrgencyPick, inControl, rowProps, useListKeys } from "../components/ListTools";
import { PreviewPanel } from "../components/PreviewPanel";
import { useRequestActions, type RequestActions } from "../components/RequestActions";
import s from "./Inbox.module.css";
import a from "./Appeals.module.css";

/**
 * A7e · Appeals. Whoever placed the block decides: Ecomdy sees appeals of its own blocks (its customers and partners'
 * customers), a partner sees appeals of the blocks it placed.
 * A partner with no active account can't decide: its appeals come to Ecomdy, with the label "No active partner account".
 * It stays there, and the partner can only read it ("Handled by Ecomdy").
 * Tabs: To decide (late first) · Decided (the appeal history, newest decision first).
 * Opening a row goes to the appeal page (/admin/ecomdy/appeals/:id): block, appeal + proof, history, Unblock / Keep block.
 * Filters live in the address (?tab=…&partner=…&product=…), so Back from an appeal keeps them.
 */

interface Loaded {
  conversations: Conversation[];
  appeals: Map<ID, Appeal>;
  blocks: Map<ID, AccountBlock>;
  team: Agent[];
  partners: Partner[];
  products: Product[];
}

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Loaded };

type TabId = "to_decide" | "ecomdy" | "decided";
const tabs: { id: TabId; label: string; empty: string }[] = [
  { id: "to_decide", label: "To decide", empty: "No appeals waiting. When a customer appeals a block, it shows up here." },
  // Partners only, and only when there are some: theirs that moved to Ecomdy (read only).
  { id: "ecomdy", label: "With Ecomdy", empty: "No appeals with Ecomdy." },
  { id: "decided", label: "Decided", empty: "No decided appeals yet. Once you Unblock or Keep block, the appeal moves here." },
];
const isTabId = (v: string | null): v is TabId => tabs.some((t) => t.id === v);

/** "own" = Ecomdy's own customers; otherwise a partner id. */
const OWN = "own";

interface AppealRow extends InboxRow {
  conversation: Conversation;
  appeal: Appeal | null;
  block: AccountBlock | null;
  /** The partner's name, or "Ecomdy customer" for Ecomdy's own. */
  partnerLabel: string;
  /** Partner id, or OWN for Ecomdy's own customers (the Partner filter). */
  partnerKey: string;
  /** Who placed the block: the Ecomdy staff member, or the team when the block doesn't name one. */
  blockedBy: string;
  /** 1 = first appeal on this block, 2 = second… */
  appealNumber: number;
}

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : "Something went wrong. Try again.");
const shortDate = dueDateText;
const dayDate = (iso: string) => dayText(iso); // admin clock (UTC+7, lib/time)
const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

export function Appeals() {
  const [state, setState] = useState<State>({ kind: "loading" });
  // Entrance on first load (lib/motion); later tab / filter changes only crossfade the list.
  const entrance = useEntrance(state.kind !== "loading", { tabs: true });
  const [params, setParams] = useSearchParams();
  const listFade = useSwapFade(params.toString());
  const navigate = useNavigate();
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const load = useCallback(async (): Promise<State> => {
    try {
      const [all, team, partners, products] = await Promise.all([
        api.listConversations(me, { appealsOnly: true }),
        api.listTeam(me),
        api.listPartners(),
        api.listProducts(),
      ]);
      const conversations = all.filter((c) => isAppeal(c) && isShown(c));
      const ids = conversations.flatMap((c) => (c.appealId ? [c.appealId] : []));
      const [appealList, blockList] = await Promise.all([
        Promise.all(ids.map((id) => api.getAppeal(id))),
        Promise.all(ids.map((id) => api.getBlockForAppeal(me, id))),
      ]);
      const appeals = new Map(appealList.map((x) => [x.id, x]));
      const blocks = new Map(blockList.map((b) => [b.id, b]));
      return { kind: "ready", data: { conversations, appeals, blocks, team, partners, products } };
    } catch (err) {
      return { kind: "error", message: errorText(err) };
    }
  }, []);

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    load().then(setState);
  }, [load]);

  // Load, and re-read quietly whenever a request changes (assign, Unblock, Keep block).
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    load().then((next) => {
      if (!live) return;
      setState((prev) => (next.kind === "error" && prev.kind === "ready" ? prev : next));
    });
    return () => { live = false; };
  }, [load, version]);

  function setParam(key: "tab" | "partner" | "product", value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  }

  function clearFilters() {
    const next = new URLSearchParams(params);
    next.delete("partner");
    next.delete("product");
    setParams(next, { replace: true });
  }

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = shownTabs[(index + step + shownTabs.length) % shownTabs.length];
    setParam("tab", next.id === "to_decide" ? "" : next.id);
    tabRefs.current[next.id]?.focus();
  }

  // ---------- Derived data ----------
  const data = state.kind === "ready" ? state.data : null;
  const allRows: AppealRow[] = data
    ? data.conversations.map(withLocal).map((c) => {
        const appeal = c.appealId ? data.appeals.get(c.appealId) ?? null : null;
        const block = appeal ? data.blocks.get(appeal.blockId) ?? null : null;
        const partner = data.partners.find((p) => p.id === c.partnerId);
        // Earlier appeals on the same block (sent before this one).
        const earlier = appeal ? [...data.appeals.values()].filter((x) => x.blockId === appeal.blockId && x.sentAt < appeal.sentAt).length : 0;
        return {
          ...toRow(c, data),
          conversation: c,
          appeal,
          block,
          partnerLabel: c.partnerId === null ? "Ecomdy customer" : partner?.name ?? "Partner",
          partnerKey: c.partnerId ?? OWN,
          blockedBy: data.team.find((x) => x.id === block?.blockedByAgentId)?.firstName ?? (block?.blockedBy === "partner" ? partner?.name ?? "Partner" : "Ecomdy"),
          appealNumber: earlier + 1,
        };
      })
    : [];

  const tabOf = (r: AppealRow): TabId => (isDecided(r.appeal) ? "decided" : isPartner() && r.escalated ? "ecomdy" : "to_decide");
  const shownTabs = tabs.filter((t) => t.id !== "ecomdy" || allRows.some((r) => tabOf(r) === "ecomdy"));
  const tab: TabId = shownTabs.some((t) => t.id === params.get("tab")) && isTabId(params.get("tab")) ? (params.get("tab") as TabId) : "to_decide";
  // Sliding underline (counts change tab widths, so re-measure when the data or filters change).
  const tabsRef = useTabIndicator(tab, state, params.toString());
  const currentTab = tabs.find((t) => t.id === tab)!;

  const partnerOptions = data
    ? [
        ...(allRows.some((r) => r.partnerKey === OWN) ? [{ value: OWN, label: "Ecomdy customers" }] : []),
        ...data.partners.filter((p) => allRows.some((r) => r.partnerKey === p.id)).map((p) => ({ value: p.id, label: p.name })),
      ]
    : [];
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
  const partnerParam = partnerOptions.some((o) => o.value === params.get("partner")) ? params.get("partner")! : "";
  const productParam = productOptions.some((o) => o.value === params.get("product")) ? params.get("product")! : "";
  const filtersOn = Boolean(partnerParam || productParam);

  const filtered = allRows.filter((r) => (!partnerParam || r.partnerKey === partnerParam) && (!productParam || r.productId === productParam));
  const counts: Record<TabId, number> = {
    to_decide: filtered.filter((r) => tabOf(r) === "to_decide").length,
    ecomdy: filtered.filter((r) => tabOf(r) === "ecomdy").length,
    decided: filtered.filter((r) => tabOf(r) === "decided").length,
  };
  const inThisTab = filtered.filter((r) => tabOf(r) === tab);
  const rows = tab !== "decided"
    ? inThisTab.sort(byReplyDue)
    : inThisTab.sort((x, y) => (y.appeal?.decidedAt ?? "").localeCompare(x.appeal?.decidedAt ?? ""));
  const backSearch = params.toString() ? `?${params}` : "";
  // Header line: every appeal still to decide (not affected by filters), like the sidebar count.
  const allToDecide = allRows.filter((r) => tabOf(r) === "to_decide").length;

  function openRow(ev: MouseEvent<HTMLTableRowElement>, id: ID) {
    if (!inControl(ev)) open(id);
  }
  const open = (id: ID) => navigate(`${BASE_PATH}/appeals/${id}`, { state: { from: backSearch } });

  // Row tools (components/ListTools), without ticks and Solve: an appeal ends with Unblock / Keep block on its own page.
  const byId = new Map(allRows.map((r) => [r.id, r.conversation]));
  const ra = useRequestActions(data?.team ?? []);
  const [previewId, setPreviewId] = useState<ID | null>(null);
  const previewRow = allRows.find((r) => r.id === previewId);
  useListKeys({ byId, ra, open, preview: previewRow ? previewId : null, setPreview: setPreviewId });

  return (
    <main className={`${s.inbox} ${s.listPage}`} {...entrance.attrs}>
      <header className={s.header}>
        <div className={`${s.titleBlock} enter-title`}>
          <h1>Appeals</h1>
          <p className={s.subtitle}>
            {data && `${allToDecide} ${allToDecide === 1 ? "appeal" : "appeals"} to decide · `}{todayLabel()}
          </p>
        </div>
        {data && (
          <div className={`${s.filters} enter-filters`}>
            {!isPartner() && <Dropdown chip label="Partner" value={partnerParam} onChange={(v) => setParam("partner", v)}
              options={[{ value: "", label: "All partners" }, ...partnerOptions]} />}
            <Dropdown chip label="Product" value={productParam} onChange={(v) => setParam("product", v)}
              options={[{ value: "", label: "All products" }, ...productOptions]} />
          </div>
        )}
      </header>

      <LateReminder rows={allRows} appeals />

      <div ref={tabsRef} className={`${s.tabs} motion-tabs enter-tabs`} role="tablist" aria-label="Appeals">
        {shownTabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { tabRefs.current[t.id] = el; }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="appeals-panel"
            tabIndex={tab === t.id ? 0 : -1}
            className={s.tab}
            onClick={() => setParam("tab", t.id === "to_decide" ? "" : t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {t.label}
            {data && <CountBadge n={counts[t.id]} className={s.count} />}
          </button>
        ))}
      </div>

      {/* key: the content fades in when the tab changes. */}
      <section key={tab} id="appeals-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={`${s.panel} motion-fade`}>
        {state.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load appeals. {state.message}</p>
            <Button variant="secondary" onClick={reload}>Retry</Button>
          </div>
        )}

        {state.kind === "loading" && <LoadingTable />}

        {data && rows.length === 0 && (
          <div className={`${s.empty} enter-list`}>
            <p>{filtersOn ? "No appeals match these filters." : currentTab.empty}</p>
            {filtersOn && <Button variant="link" onClick={clearFilters}>Clear filters</Button>}
          </div>
        )}

        {data && rows.length > 0 && (
          <div className={`admin-table-card ${s.card}`}>
            <div className="admin-table-scroll">
            <table className={`admin-table ${s.table} ${a.table}`}>
              <caption className="sr-only">
                {tab === "ecomdy" ? "Appeals with Ecomdy. Sorted by decide-by date, late first." : tab === "to_decide" ? "Appeals to decide. Sorted by decide-by date, late first." : "Decided appeals. Newest decision first."}
              </caption>
              <Head tab={tab} />
              <tbody key={params.toString()} className={`enter-rows ${listFade}`}>
                {rows.map((r) => (
                  <Row key={r.id} row={r} ra={ra} previewed={r.id === previewId} onPreview={() => setPreviewId(r.id)} onGo={() => open(r.id)} tab={tab} backSearch={backSearch} team={data.team}
                    onOpen={(ev) => openRow(ev, r.id)} />
                ))}
              </tbody>
            </table>
            </div>
            <footer className={`admin-table-footer ${s.footer}`}>
              <span>{tab !== "decided" ? "Sorted by decide-by date · Late first" : "Newest decision first"}</span>
              <span aria-live="polite">Showing {rows.length} of {allRows.length}</span>
            </footer>
          </div>
        )}

        <p className="admin-table-note">
          <LockIcon /> {isPartner() ? "Only appeals of blocks your team placed. Whoever placed the block decides."
            : "Appeals of blocks Ecomdy placed, and appeals from partners with no active account."}
        </p>
      </section>

      {data && previewRow && (
        <PreviewPanel c={previewRow.conversation} row={previewRow} team={data.team} ra={ra} from={backSearch} due={decideBy(previewRow)}
          href={`${BASE_PATH}/appeals/${previewRow.id}`} onClose={() => setPreviewId(null)} />
      )}
      {ra.ui}
    </main>
  );
}

function Head({ tab }: { tab: TabId }) {
  return (
    <thead>
      <tr>
        <th scope="col">Urgency</th>
        <th scope="col">Request</th>
        <th scope="col">{tab !== "decided" ? <>Decide by <span className="admin-table-unit">(working time)</span></> : "Decision"}</th>
        <th scope="col">Customer email</th>
        <th scope="col">Block reason</th>
        <th scope="col">Blocked by</th>
        {!isPartner() && <th scope="col">Partner</th>}
        <th scope="col">Product</th>
        <th scope="col" className="admin-table-chevron"><span className="sr-only">Actions</span></th>
      </tr>
    </thead>
  );
}

/** Decide by, one line: "Late · 2 days" / "Very late · 3 days", the date, or "Paused". Full text on hover. */
const decideBy = (row: AppealRow): Parameters<typeof DueText>[0] =>
  !row.dueAt
    ? { text: row.status === "waiting" ? "Paused" : "—", full: row.status === "waiting" ? "Waiting for the customer: the decide-by clock is paused." : undefined }
    : row.overdue && !isDecided(row.appeal) ? { row } : { text: shortDate(row.dueAt), full: `Decide by ${fullDateText(row.dueAt)}` };

function Row({ row, ra, previewed, onPreview, onGo, tab, backSearch, team, onOpen }: {
  ra: RequestActions; previewed: boolean; onPreview: () => void; onGo: () => void;
  row: AppealRow; tab: TabId; backSearch: string; team: Agent[];
  onOpen: (ev: MouseEvent<HTMLTableRowElement>) => void;
}) {
  const decider = row.appeal?.decidedBy ? team.find((x) => x.id === row.appeal!.decidedBy)?.firstName ?? (isPartner() && row.escalated ? ECOMDY_TEAM : "Your team") : null;
  return (
    <tr className={`admin-table-row ${s.row}`} onClick={onOpen}
      data-on={previewed ? "" : undefined} {...rowProps(row.conversation, ra, { open: onGo, preview: onPreview })}>
      {/* Urgency first, the same column as the Inbox (dot + word). */}
      <td className={s.urgencyCell}><UrgencyPick c={row.conversation} row={row} ra={ra} /></td>
      <RequestCell to={`${BASE_PATH}/appeals/${row.id}`} from={backSearch} title={row.title}
        meta={`#${row.id} · ${ordinal(row.appealNumber)} appeal`}
        note={row.escalated ? <EscalationTag c={row.conversation} /> : undefined} />
      {tab !== "decided" ? (
        <DueCell {...decideBy(row)} />
      ) : (
        <td>
          <strong className={row.appeal?.status === "unblocked" ? a.unblocked : a.kept}>
            {row.appeal?.status === "unblocked" ? "Unblocked" : "Kept blocked"}
          </strong>
          {row.appeal?.decidedAt && <span className={s.meta}>{decider} · {dayDate(row.appeal.decidedAt)}</span>}
        </td>
      )}
      <EmailCell email={row.email} verified={row.emailVerified} />
      <td><span className={a.reason} data-cut>{row.block?.reason ?? "—"}</span></td>
      <td data-cut>{row.blockedBy}</td>
      {!isPartner() && <td data-cut>{row.partnerLabel}</td>}
      <td data-cut>{row.productName}</td>
      <RowActions c={row.conversation} ra={ra} onOpen={onGo} onPreview={onPreview} />
    </tr>
  );
}

function LoadingTable() {
  return (
    <div className={`admin-table-card ${s.card}`}>
      <div className="admin-table-scroll">
      <table className={`admin-table ${s.table} ${a.table}`} aria-busy="true">
        <caption className="sr-only">Loading appeals…</caption>
        <Head tab="to_decide" />
        <tbody aria-hidden="true">
          {Array.from({ length: 3 }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: isPartner() ? 8 : 9 }, (_, j) => (
                <td key={j}><span className={s.bar} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      <span className="sr-only" role="status">Loading appeals…</span>
    </div>
  );
}
