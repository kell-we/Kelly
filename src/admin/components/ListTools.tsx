import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import type { Conversation, ID } from "@shared/types";
import { can } from "../lib/actions";
import { KEYS, useShortcuts } from "../lib/keys";
import type { InboxRow } from "../lib/requests";
import { icons } from "./icons";
import { themeRoot } from "./Menu";
import { OwnerName } from "./OwnerName";
import { under, type RequestActions } from "./RequestActions";
import { UrgencyPill } from "./UrgencyPill";
import { WorkButton } from "./WorkButton";
import s from "./ListTools.module.css";

/**
 * What the request lists (Inbox, Escalated, Appeals) share on top of the table: hover buttons, clickable urgency and
 * owner, checkboxes + the bulk bar, the right-click menu and the keyboard extras. The rules are in lib/actions.
 */

// ---------- Cells ----------

/** Urgency (dot + word). Clickable when this person may change it: opens the picker right there. */
export function UrgencyPick({ c, row, ra }: { c: Conversation; row: Pick<InboxRow, "urgency">; ra: RequestActions }) {
  const word = <UrgencyPill urgency={row.urgency} dot />;
  if (!can(c).urgency) return word;
  return (
    <button type="button" className={s.pick} data-pick="urgency" aria-haspopup="menu" data-hint="Change urgency" data-hint-key={KEYS.urgency}
      onClick={(e) => ra.pickUrgency(c, under(e.currentTarget))}>
      {word}<span className="sr-only">. Change urgency</span>
    </button>
  );
}

/** Owner. Clickable for the team leader only; everyone else sees the name. */
export function OwnerPick({ c, row, ra }: { c: Conversation; row: InboxRow; ra: RequestActions }) {
  if (!can(c).reassign) return <OwnerName row={row} />;
  return (
    <button type="button" className={s.pick} data-pick="owner" aria-haspopup="menu" data-hint="Reassign" data-hint-key={KEYS.reassign}
      onClick={(e) => ra.pickOwner([c], under(e.currentTarget))}>
      <OwnerName row={row} /><span className="sr-only">. Reassign</span>
    </button>
  );
}

/** The last cell: the chevron, and on hover (or keyboard focus) the small buttons over the end of the row. */
export function RowActions({ c, ra, onPreview }: { c: Conversation; ra: RequestActions; onPreview: () => void }) {
  const allowed = can(c);
  return (
    <td className={`admin-table-chevron ${s.actionsCell}`}>
      <span aria-hidden="true">›</span>
      <span className={s.actions}>
        {allowed.assignMe && (
          <button type="button" className={s.iconBtn} aria-label={`Assign #${c.id} to me`} data-hint="Assign to me" data-hint-key={KEYS.assignMe} onClick={() => ra.assignMe([c])}>{icons.assignMe}</button>
        )}
        {allowed.solve && (
          <button type="button" className={s.iconBtn} aria-label={`Solve #${c.id}${allowed.solveOff ? `. ${allowed.solveOff}` : ""}`}
            data-hint={allowed.solveOff ?? "Solve"} data-hint-key={allowed.solveOff ? undefined : KEYS.solve}
            aria-disabled={allowed.solveOff || ra.busy.has(c.id) ? true : undefined}
            onClick={() => { if (!allowed.solveOff && !ra.busy.has(c.id)) ra.solve([c]); }}>{icons.solve}</button>
        )}
        <button type="button" className={s.iconBtn} aria-label={`Preview #${c.id}`} data-hint="Preview" data-hint-key={KEYS.preview} onClick={onPreview}>{icons.preview}</button>
      </span>
    </td>
  );
}

// ---------- Checkboxes + bulk bar ----------

/** Can it be picked for a bulk action? Never appeals, solved requests, or ones the other side handles. */
export const canBulk = (c: Conversation) => { const a = can(c); return !c.appealId && (a.reassign || a.solve); };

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

export function CheckHead({ bulk }: { bulk?: Bulk }) {
  const ref = useRef<HTMLInputElement>(null);
  const some = !!bulk && bulk.picked.length > 0;
  const all = some && bulk.picked.length === bulk.able.length;
  useEffect(() => { if (ref.current) ref.current.indeterminate = some && !all; }, [some, all]);
  return (
    <th scope="col" className={s.checkCell}>
      <label className={s.check}>
        <input ref={ref} type="checkbox" checked={all} disabled={!bulk?.able.length} onChange={() => bulk?.toggleAll()} aria-label="Select all requests on this page" data-hint={bulk?.able.length ? "Select all" : undefined} />
      </label>
    </th>
  );
}

export function CheckCell({ c, bulk }: { c: Conversation; bulk: Bulk }) {
  return (
    <td className={s.checkCell}>
      {canBulk(c) && (
        <label className={s.check}>
          <input type="checkbox" checked={bulk.has(c.id)} onChange={() => bulk.toggle(c.id)} aria-label={`Select #${c.id}`} />
        </label>
      )}
    </td>
  );
}

/** "3 selected · Assign to… · Solve · Clear", at the bottom of the screen while something is ticked. */
export function BulkBar({ bulk, ra }: { bulk: Bulk; ra: RequestActions }) {
  const n = bulk.picked.length;
  if (!n) return null;
  const assignable = bulk.picked.filter((c) => can(c).reassign);
  const solvable = bulk.picked.filter((c) => can(c).solve && !can(c).solveOff);
  return createPortal(
    <div className={s.bar} role="region" aria-label="Selected requests" data-bulk-bar>
      <span className={s.barCount} role="status">{n} selected</span>
      {assignable.length > 0 && (
        <WorkButton variant="secondary" aria-haspopup="menu" onClick={(e) => ra.pickOwner(assignable, under(e.currentTarget))}>Assign to…</WorkButton>
      )}
      <WorkButton variant="secondary" loading={ra.busy.size > 0} disabled={!solvable.length} onClick={() => ra.solve(solvable, n - solvable.length)}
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
export const inControl = (e: MouseEvent) => (e.target as HTMLElement).closest("a, button, label, input") !== null;

/** Spread on each <tr>. */
export function rowProps(c: Conversation, ra: RequestActions, go: { open: () => void; preview: () => void }) {
  return {
    "data-row": c.id,
    tabIndex: -1,
    onContextMenu: (e: MouseEvent<HTMLTableRowElement>) => {
      e.preventDefault();
      // From the keyboard (Menu key / Shift+F10) there's no mouse position: open it under the row's start.
      const r = e.currentTarget.getBoundingClientRect();
      ra.rowMenu(c, e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: r.left + 48, y: r.bottom - 8 }, go);
    },
  };
}

/**
 * Keyboard extras on a list: J / K move, Enter opens, P previews, A / U / R / S act on the row, Esc closes the preview
 * or clears the ticks. The row the keys act on has the focus ring (or is the one in the preview).
 */
export function useListKeys({ byId, ra, open, preview, setPreview, bulk }: {
  byId: Map<ID, Conversation>; ra: RequestActions; open: (id: ID) => void;
  preview: ID | null; setPreview: (id: ID | null) => void; bulk?: Bulk;
}) {
  const last = useRef<ID | null>(null);
  useShortcuts((e) => {
    const rows = [...document.querySelectorAll<HTMLElement>("tr[data-row]")];
    if (!rows.length) return;
    const focused = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("tr[data-row]") ?? null;
    if (e.key === "Escape") {
      if (preview) { e.preventDefault(); setPreview(null); rows.find((r) => r.dataset.row === preview)?.focus(); }
      else if (bulk?.picked.length) { e.preventDefault(); bulk.clear(); }
      return;
    }
    const key = e.key.toUpperCase();
    if (key === "J" || key === "K") {
      e.preventDefault();
      const from = rows.findIndex((r) => r === focused || (!focused && r.dataset.row === (preview ?? last.current)));
      const next = rows[from < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, from + (key === "J" ? 1 : -1)))];
      next.focus();
      last.current = next.dataset.row!;
      if (preview) setPreview(next.dataset.row!);
      return;
    }
    const row = focused ?? (preview ? rows.find((r) => r.dataset.row === preview) ?? null : null);
    const c = row && byId.get(row.dataset.row!);
    if (!row || !c) return;
    if (e.key === "Enter") { if (document.activeElement === row) { e.preventDefault(); open(c.id); } return; }
    const at = (pick: string) => under(row.querySelector(`[data-pick="${pick}"]`) ?? row);
    const run: Record<string, () => void> = {
      [KEYS.preview]: () => setPreview(preview === c.id ? null : c.id),
      [KEYS.assignMe]: () => ra.assignMe([c]),
      [KEYS.urgency]: () => ra.pickUrgency(c, at("urgency")),
      [KEYS.reassign]: () => ra.pickOwner([c], at("owner")),
      [KEYS.solve]: () => { if (can(c).solve) ra.solve([c]); },
    };
    if (!e.shiftKey && run[key]) { e.preventDefault(); run[key](); }
  });
}

