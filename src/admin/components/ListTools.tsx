import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import type { Conversation, ID } from "@shared/types";
import { can } from "../lib/actions";
import { canAct } from "../lib/adminApi";
import { KEYS, mouseIsLatest, useShortcuts } from "../lib/keys";
import { me } from "../lib/me";
import type { InboxRow } from "../lib/requests";
import { EdgeLight } from "./EdgeLight";
import { icons } from "./icons";
import { themeRoot } from "./Menu";
import { under, underRight, type RequestActions } from "./RequestActions";
import { UrgencyPill } from "./UrgencyPill";
import { WorkButton } from "./WorkButton";
import s from "./ListTools.module.css";

/**
 * What the request lists (Inbox, Appeals) share on top of the table: hover buttons, clickable
 * urgency, checkboxes + the bulk bar, the row menu (right-click or ⋯) and the keyboard extras. The rules are in lib/actions.
 */

// ---------- Cells ----------

/** Urgency (dot + word). Clickable when this person may change it: opens the picker right there. */
export function UrgencyPick({ c, row, ra }: { c: Conversation; row: Pick<InboxRow, "urgency">; ra: RequestActions }) {
  const word = <UrgencyPill urgency={row.urgency} dot />;
  if (!can(c).urgency) return word;
  return (
    <button type="button" className={s.pick} data-pick="urgency" aria-haspopup="menu" data-hint="Change urgency" data-hint-key={KEYS.urgency}
      onClick={(e) => ra.pickUrgency([c], under(e.currentTarget))}>
      {word}<span className="sr-only">. Change urgency</span>
    </button>
  );
}

/**
 * The last cell: the chevron, and on hover (or keyboard focus) Solve, Preview and ⋯ in its place. The column is always
 * wide enough for them, so nothing moves and nothing gets covered. Touch screens: ⋯ always shows, and it has the rest.
 */
export function RowActions({ c, ra, onOpen, onPreview }: { c: Conversation; ra: RequestActions; onOpen: () => void; onPreview: () => void }) {
  const allowed = can(c);
  const menuOpen = ra.rowMenuFor === c.id;
  const phase = ra.busy.get(c.id);
  const off = allowed.solveOff && "Reply first";
  return (
    <td className={`admin-table-chevron ${s.actionsCell}`}>
      <span className={s.chevron} aria-hidden="true">›</span>
      <span className={s.actions}>
        {allowed.solve && (
          <button type="button" className={`${s.iconBtn} ${s.solveBtn}`} aria-label={phase ? `${phase === "saving" ? "Solving" : "Solved"} #${c.id}` : `Solve #${c.id}${off ? `. ${off}` : ""}`}
            data-hint={phase ? undefined : off || "Solve"} data-hint-key={off || phase ? undefined : KEYS.solve}
            aria-disabled={off || phase ? true : undefined}
            onClick={() => { if (!off && !phase) ra.solve([c]); }}>{icons.solve}{phase === "saving" ? <EdgeLight round /> : phase && <SolveTick />}</button>
        )}
        <button type="button" className={s.iconBtn} aria-label={`Preview #${c.id}`} data-hint="Preview" data-hint-key={KEYS.preview} onClick={onPreview}>{icons.preview}</button>
        <button type="button" className={`${s.iconBtn} ${s.more}`} aria-label="More actions" aria-haspopup="menu" aria-expanded={menuOpen}
          data-more data-hint={menuOpen ? undefined : "More actions"}
          onClick={(e) => (menuOpen ? ra.closeMenu() : ra.rowMenu(c, underRight(e.currentTarget), { open: onOpen, preview: onPreview }))}>{icons.more}</button>
      </span>
    </td>
  );
}

/** Over the tick button while its request is being solved: first the light (EdgeLight), then this green circle with a white tick (lib/solving). */
function SolveTick() {
  return (
    <svg className={`${s.tick} ${s.solved}`} viewBox="0 0 28 28" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="14" cy="14" r="12.5" pathLength={1} />
      <path d="m8.5 14.6 3.7 3.7 7.3-8" pathLength={1} />
    </svg>
  );
}

// ---------- Checkboxes + bulk bar ----------

/** Can it be picked for a bulk action? Never appeals or solved requests. */
export const canBulk = (c: Conversation) => { const a = can(c); return !c.appealId && a.solve; };

/** Why a row can't be picked. */
const whyNot = (c: Conversation) =>
  c.appealId ? "Appeals are decided one by one" : canAct(me, c) ? "Already solved" : "Ecomdy has this request now";

/** Which rows are ticked. Only rows on screen count, so a bulk action never touches something you can't see. */
export function useBulk(shown: Conversation[]) {
  const [ticked, setTicked] = useState<ReadonlySet<ID>>(new Set());
  const able = shown.filter(canBulk);
  const picked = able.filter((c) => ticked.has(c.id));
  return {
    able, picked,
    has: (id: ID) => picked.some((c) => c.id === id),
    toggle: (id: ID) => setTicked((t) => { const n = new Set(t); if (n.has(id)) n.delete(id); else n.add(id); return n; }),
    toggleAll: () => setTicked(picked.length === able.length ? new Set() : new Set(able.map((c) => c.id))),
    clear: () => setTicked(new Set()),
  };
}
export type Bulk = ReturnType<typeof useBulk>;

/**
 * The tick boxes are always there (Tab and screen readers find them) but see-through until needed: on the row or header
 * under the mouse, on focus, when ticked, and on every row while something is selected ([data-selecting] on the table).
 * The whole cell is the click area, and a click in it never opens the request.
 */
export function CheckHead({ bulk }: { bulk?: Bulk }) {
  const ref = useRef<HTMLInputElement>(null);
  const some = !!bulk && bulk.picked.length > 0;
  const all = some && bulk.picked.length === bulk.able.length;
  useEffect(() => { if (ref.current) ref.current.indeterminate = some && !all; }, [some, all]);
  return (
    <th scope="col" className={s.checkCell} data-check>
      <label className={s.check}>
        <input ref={ref} type="checkbox" checked={all} disabled={!bulk?.able.length} onChange={() => bulk?.toggleAll()} aria-label="Select all requests on this page" data-hint={bulk?.able.length ? "Select all" : undefined} />
      </label>
    </th>
  );
}

export function CheckCell({ c, bulk }: { c: Conversation; bulk: Bulk }) {
  const able = canBulk(c);
  return (
    <td className={s.checkCell} data-check>
      {/* Nothing here can be selected (e.g. a list of solved requests): no boxes at all. */}
      {bulk.able.length > 0 && (
        <label className={s.check} data-hint={able ? undefined : whyNot(c)}>
          <input type="checkbox" checked={bulk.has(c.id)} disabled={!able} onChange={() => bulk.toggle(c.id)} aria-label={able ? `Select #${c.id}` : `Select #${c.id}. ${whyNot(c)}`} />
        </label>
      )}
    </td>
  );
}

/** "3 selected · Solve · Clear", at the bottom of the screen while something is ticked. */
export function BulkBar({ bulk, ra }: { bulk: Bulk; ra: RequestActions }) {
  const n = bulk.picked.length;
  if (!n) return null;
  const solvable = bulk.picked.filter((c) => can(c).solve && !can(c).solveOff);
  return createPortal(
    <div className={s.bar} role="region" aria-label="Selected requests" data-bulk-bar>
      <span className={s.barCount} role="status">{n} selected</span>
      <WorkButton variant="secondary" loading={bulk.picked.some((c) => ra.busy.has(c.id))} loadingLabel="Solving…" disabled={!solvable.length} onClick={() => ra.solve(solvable, n - solvable.length)}
        data-hint={solvable.length ? undefined : "Reply to the customer first"}>
        {solvable.length && solvable.length < n ? `Solve ${solvable.length} of ${n}` : "Solve"}
      </WorkButton>
      {!solvable.length && <span className={s.barNote}>Reply before you solve</span>}
      <button type="button" className={s.barClear} onClick={bulk.clear}>Clear</button>
    </div>,
    themeRoot(),
  );
}

// ---------- Rows: open, right-click, keyboard ----------

/** Clicks on links, buttons and checkboxes inside a row do their own thing; anywhere else opens the request. */
export const inControl = (e: MouseEvent) => (e.target as HTMLElement).closest("a, button, label, input, [data-check]") !== null;

/** Spread on each <tr>. */
export function rowProps(c: Conversation, ra: RequestActions, go: { open: () => void; preview: () => void }) {
  return {
    "data-row": c.id,
    "data-solve": ra.busy.get(c.id),
    "data-menu": ra.menuFor === c.id ? "" : undefined,
    tabIndex: -1,
    onContextMenu: (e: MouseEvent<HTMLTableRowElement>) => {
      e.preventDefault();
      // From the keyboard (Menu key / Shift+F10) there's no mouse position: open it under the row's start.
      const r = e.currentTarget.getBoundingClientRect();
      const row = e.currentTarget;
      ra.rowMenu(c, e.clientX || e.clientY ? { x: e.clientX, y: e.clientY, row } : { x: r.left + 48, y: r.bottom - 8, row }, go);
    },
  };
}

/**
 * Keyboard extras on a list: J / K move, Enter opens, P previews, U / S act on the request, Esc closes the preview
 * or clears the ticks. U / S: every ticked row if there are any. Else one row: the one under the mouse, or the one
 * with keyboard focus, or the one in the preview. Split view: the same, with its selected request (J / K: SplitView).
 */
export function useListKeys({ byId, ra, open, preview, setPreview, bulk }: {
  byId: Map<ID, Conversation>; ra: RequestActions; open: (id: ID) => void;
  preview: ID | null; setPreview: (id: ID | null) => void; bulk?: Bulk;
}) {
  const last = useRef<ID | null>(null);
  useShortcuts((e) => {
    const rows = [...document.querySelectorAll<HTMLElement>("[data-row]")];
    if (!rows.length) return;
    const split = rows[0].tagName !== "TR";
    const focused = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-row]") ?? null;
    if (e.key === "Escape") {
      if (preview) { e.preventDefault(); setPreview(null); rows.find((r) => r.dataset.row === preview)?.focus(); }
      else if (bulk?.picked.length) { e.preventDefault(); bulk.clear(); }
      return;
    }
    const key = e.key.toUpperCase();
    if (key === "J" || key === "K") {
      if (split) return;
      e.preventDefault();
      const from = rows.findIndex((r) => r === focused || (!focused && r.dataset.row === (preview ?? last.current)));
      const next = rows[from < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, from + (key === "J" ? 1 : -1)))];
      next.focus();
      last.current = next.dataset.row!;
      if (preview) setPreview(next.dataset.row!);
      return;
    }
    const hovered = rows.find((r) => r.matches(":hover")) ?? null;
    const row = (mouseIsLatest() ? hovered : null) ?? focused ?? rows.find((r) => (split ? r.ariaSelected === "true" : r.dataset.row === preview)) ?? hovered;
    const c = row ? byId.get(row.dataset.row!) ?? null : null;
    if (e.key === "Enter") {
      // A focused link or button keeps its own Enter.
      const on = document.activeElement;
      if (c && (on === null || on === document.body || on === focused)) { e.preventDefault(); open(c.id); }
      return;
    }
    const picked = bulk?.picked ?? [];
    const cs = picked.length ? picked : c ? [c] : [];
    if (!cs.length) return;
    const at = () => under(row?.querySelector('[data-pick="urgency"]') ?? row ?? document.querySelector("[data-bulk-bar]") ?? document.body);
    const run: Record<string, () => void> = {
      [KEYS.preview]: () => { if (c && !split) setPreview(preview === c.id ? null : c.id); },
      [KEYS.urgency]: () => ra.pickUrgency(cs, at()),
      [KEYS.solve]: () => {
        const ready = cs.filter((x) => can(x).solve && !can(x).solveOff);
        if (ready.length) ra.solve(ready, cs.length - ready.length); else if (cs.some((x) => can(x).solve)) ra.solve(cs);
      },
    };
    if (!e.shiftKey && run[key]) { e.preventDefault(); run[key](); }
  });
}

