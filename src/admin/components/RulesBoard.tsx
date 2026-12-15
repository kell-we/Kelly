import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import type { ID } from "@shared/types";
import { categoryTabs } from "../lib/library";
import { prefersReducedMotion } from "../lib/motion";
import {
  FALLBACK_RULE_ID, hoursFor, hoursLabel, scopeOfViewer, urgencyLabel, urgencyOrder, type Urgency, type UrgencyRule,
} from "../lib/urgencyRules";
import { me } from "../lib/me";
import s from "./RulesBoard.module.css";
import { NotUsedTag } from "./NotUsedTag";

/** "reply in 1h": the reply time comes from the column (this side's Settings → Reply time per urgency), so cards don't repeat it. */
const replyIn = (u: Urgency) => `reply in ${hoursLabel(hoursFor(scopeOfViewer(me), u))}`;
/** "Urgent · reply in 1h" (preview result, toasts). */
export const urgencyLine = (u: Urgency) => `${urgencyLabel[u]} · ${replyIn(u)}`;

const categoryName = (r: UrgencyRule) => categoryTabs.find((c) => c.id === r.category)?.label ?? "Other";

/**
 * Chatbot knowledge → Urgency rules, as a board: one column per urgency (Urgent, Normal, Low).
 * Admins change a rule's urgency by dragging its card to another column, or with the card's "⋯" menu
 * (Move to…: the keyboard way). Agents see the same board without the menu and without dragging.
 * The default rule ("Anything else") always sits at the bottom of its column.
 */
export function RulesBoard({ rules, matchedThisWeek, isAdmin, searching, flashId, onEdit, onMove, onDelete, onAdd }: {
  /** This side's rules, with the category tab and search applied. */
  rules: UrgencyRule[];
  matchedThisWeek: (r: UrgencyRule) => number;
  isAdmin: boolean;
  /** A search is on: an empty column says nothing matches, not "No rules yet". */
  searching: boolean;
  /** "Test a message": the matched card, outlined for a few seconds. */
  flashId: ID | null;
  onEdit: (r: UrgencyRule) => void;
  onMove: (r: UrgencyRule, to: Urgency) => void;
  onDelete: (r: UrgencyRule) => void;
  onAdd: (u: Urgency) => void;
}) {
  const [dragId, setDragId] = useState<ID | null>(null);
  const [overCol, setOverCol] = useState<Urgency | null>(null);

  // Bring the matched card into view.
  useEffect(() => {
    if (flashId) document.getElementById(`rule-card-${flashId}`)?.scrollIntoView({ block: "nearest" });
  }, [flashId]);

  const dragged = rules.find((r) => r.id === dragId) ?? null;

  function drop(e: DragEvent, to: Urgency) {
    e.preventDefault();
    if (dragged && dragged.urgency !== to) onMove(dragged, to);
    setDragId(null);
    setOverCol(null);
  }

  return (
    <div className={s.wrap}>
      <div className={s.board}>
        {urgencyOrder.map((u) => {
          // Default rule last, the rest in the order they came (category, then A–Z).
          const cards = rules.filter((r) => r.urgency === u)
            .sort((a, b) => Number(a.id === FALLBACK_RULE_ID) - Number(b.id === FALLBACK_RULE_ID));
          const dropOk = dragged !== null && dragged.urgency !== u;
          return (
            <section
              key={u}
              className={`${s.column}${overCol === u && dropOk ? ` ${s.dropping}` : ""}`}
              aria-labelledby={`rules-col-${u}`}
              onDragOver={(e) => { if (dropOk) { e.preventDefault(); setOverCol(u); } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverCol(null); }}
              onDrop={(e) => drop(e, u)}
            >
              <h2 id={`rules-col-${u}`} className={s.columnHead}>
                <span className={`${s.dot} ${s[u]}`} aria-hidden="true" />
                <span className={s.headLabel}>{urgencyLabel[u]}</span>
                <span className={s.headReply}>{replyIn(u)}</span>
                <span className={s.headCount}>{cards.length}<span className="sr-only"> {cards.length === 1 ? "rule" : "rules"}</span></span>
              </h2>
              {cards.length === 0 ? (
                <div className={s.empty}>
                  <p>{searching ? "No rules match your search." : "No rules yet"}</p>
                  {isAdmin && !searching && (
                    <button type="button" className={s.addLink} onClick={() => onAdd(u)}>Add rule</button>
                  )}
                </div>
              ) : (
                <ul className={s.cards}>
                  {cards.map((r) => (
                    <RuleCard
                      key={r.id}
                      rule={r}
                      matched={matchedThisWeek(r)}
                      isAdmin={isAdmin}
                      flashing={r.id === flashId}
                      dragging={r.id === dragId}
                      onDragStart={() => setDragId(r.id)}
                      onDragEnd={() => { setDragId(null); setOverCol(null); }}
                      onEdit={() => onEdit(r)}
                      onMove={(to) => onMove(r, to)}
                      onDelete={() => onDelete(r)}
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function RuleCard({ rule, matched, isAdmin, flashing, dragging, onDragStart, onDragEnd, onEdit, onMove, onDelete }: {
  rule: UrgencyRule;
  matched: number;
  isAdmin: boolean;
  flashing: boolean;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onEdit: () => void;
  onMove: (to: Urgency) => void;
  onDelete: () => void;
}) {
  const isDefault = rule.id === FALLBACK_RULE_ID;
  return (
    <li
      id={`rule-card-${rule.id}`}
      className={[s.card, isDefault && s.default, isAdmin && s.draggable, flashing && `${s.flash} ${s[`flash_${rule.urgency}`]}`, dragging && s.isDragging].filter(Boolean).join(" ")}
      draggable={isAdmin}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", rule.id); onDragStart(); }}
      onDragEnd={onDragEnd}
    >
      <div className={s.cardTop}>
        <p className={s.ruleText}>{rule.text}</p>
        {isAdmin && <CardMenu rule={rule} isDefault={isDefault} onEdit={onEdit} onMove={onMove} onDelete={onDelete} />}
      </div>
      {/* 2–3 things a customer might write that trigger it. */}
      {rule.examples && rule.examples.length > 0 && (
        <p className={s.examples}>
          <span className="sr-only">For example: </span>
          {rule.examples.map((e) => `“${e}”`).join(" · ")}
        </p>
      )}
      {/* Category (the same one its tab counts it under) · real matches from this side's requests this week. */}
      <p className={s.meta}>
        {categoryName(rule)}{isDefault && <span title="Used when nothing else matches"> · Default</span>} ·{" "}
        <span title="Requests that matched this rule in the last 7 days">
          {matched === 0 ? <NotUsedTag /> : `Used ${matched} ${matched === 1 ? "time" : "times"} this week`}
        </span>
      </p>
    </li>
  );
}

/** "⋯" on a card: Edit, Move to (the other two urgencies), Delete (not on the default rule). Keyboard: ↑ ↓ Home End, Esc. */
function CardMenu({ rule, isDefault, onEdit, onMove, onDelete }: {
  rule: UrgencyRule;
  isDefault: boolean;
  onEdit: () => void;
  onMove: (to: Urgency) => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const items = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role='menuitem']") ?? [])];

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const onDown = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function onMenuKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); buttonRef.current?.focus(); return; }
    if (e.key === "Tab") { setOpen(false); return; }
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const to = e.key === "ArrowDown" ? (at + 1) % list.length
      : e.key === "ArrowUp" ? (at - 1 + list.length) % list.length
      : e.key === "Home" ? 0
      : e.key === "End" ? list.length - 1
      : null;
    if (to === null) return;
    e.preventDefault();
    list[to]?.focus();
  }

  const pick = (fn: () => void) => () => { setOpen(false); fn(); };

  return (
    <div className={`${s.menuRoot}${open ? ` ${s.menuOpen}` : ""}`} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={s.menuButton}
        aria-label={`Actions for rule: ${rule.text}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); } }}
      >
        <span aria-hidden="true">⋯</span>
      </button>
      {open && (
        <div id={`${id}-menu`} ref={menuRef} role="menu" aria-label={`Rule: ${rule.text}`} className={s.menu} onKeyDown={onMenuKey}>
          <button type="button" role="menuitem" tabIndex={-1} className={s.item} onClick={pick(onEdit)}>Edit</button>
          <div role="separator" className={s.separator} />
          {urgencyOrder.filter((u) => u !== rule.urgency).map((u) => (
            <button key={u} type="button" role="menuitem" tabIndex={-1} className={s.item} onClick={pick(() => onMove(u))}>
              Move to {urgencyLabel[u]}
            </button>
          ))}
          {!isDefault && (
            <>
              <div role="separator" className={s.separator} />
              <button type="button" role="menuitem" tabIndex={-1} className={s.item} onClick={pick(onDelete)}>Delete…</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const PREVIEW_NOTE = "Preview only. The real chatbot reads the whole chat.";

/** A preview to show. `key` changes when the matched rule changes, so a new result animates in. */
export interface PreviewShown { key: number; rule: UrgencyRule; hidden: boolean }
/** What the result row draws (a copy, so the old result can fade out after the rules change). */
interface ResultView { key: number; text: string; urgency: Urgency; hidden: boolean }

/** How long the old result takes to fade out before the new one fades in. */
const SWAP_MS = 120;

/**
 * "Test a message" (prototype), full width above the category tabs: type what a customer might write
 * and see which rule it matches (lib/urgencyRules previewMatch). The result shows while typing:
 * urgency dot + level, the rule it matched, the reply time ("Anything else · Normal · reply in 4h" when no
 * rule matches). Enter or Preview also outlines the matched card on the board.
 * The result is a second row inside the box, hidden until the first preview: the box grows to show it,
 * the result fades and slides in, and a new result replaces the old one with a fade (instant with reduced motion).
 */
export function TestMessage({ value, onChange, onPreview, result }: {
  value: string;
  onChange: (v: string) => void;
  onPreview: () => void;
  result: PreviewShown | null;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const next: ResultView | null = result
    ? { key: result.key, text: result.rule.text, urgency: result.rule.urgency, hidden: result.hidden }
    : null;
  // The result on screen. While a new one waits for the old to fade out, or while the row closes, the last one stays.
  const [shownKey, setShownKey] = useState<number | null>(next?.key ?? null);
  const lastRef = useRef<ResultView | null>(next);
  // Reduced motion: no fade-out wait, the new result shows at once.
  const swapping = next !== null && shownKey !== null && next.key !== shownKey && !prefersReducedMotion();
  const view = next && !swapping ? next : lastRef.current;
  if (next && !swapping) lastRef.current = next;

  useEffect(() => {
    if (!next) { setShownKey(null); return; }
    if (next.key === shownKey) return;
    if (shownKey === null || prefersReducedMotion()) { setShownKey(next.key); return; }
    const t = window.setTimeout(() => setShownKey(next.key), SWAP_MS);
    return () => window.clearTimeout(t);
  }, [next?.key, shownKey]); // eslint-disable-line react-hooks/exhaustive-deps

  function submit(e: FormEvent) {
    e.preventDefault(); // Enter in the input submits too
    if (value.trim()) onPreview();
    else inputRef.current?.focus(); // nothing to preview yet: go to the box
  }

  return (
    <form className={s.test} onSubmit={submit} aria-labelledby={`${id}-title`}>
      {/* Top row: pill label left, "Preview only" right. */}
      <div className={s.testTop}>
        <h2 id={`${id}-title`} className={s.testLabel}><span aria-hidden="true">✦</span> Test a message</h2>
        <span className={s.testHint}>Preview only</span>
      </div>
      <div className={s.testRow}>
        <label htmlFor={`${id}-input`} className="sr-only">Customer message</label>
        <input ref={inputRef} id={`${id}-input`} className={s.testInput} value={value} placeholder="Type a customer message to see its urgency…"
          aria-describedby={`${id}-note`} onChange={(e) => onChange(e.target.value)} />
        <button type="submit" className={s.previewButton}>Preview</button>
      </div>
      <span id={`${id}-note`} className="sr-only">{PREVIEW_NOTE}</span>
      {/* Grows from 0 to its height (grid rows 0fr → 1fr). */}
      <div className={`${s.resultOuter}${next ? ` ${s.resultOpen}` : ""}`} aria-hidden={next ? undefined : true}>
        <div className={s.resultInner} role="status">
          {view && (
            <div className={s.resultDivider}>
              <div key={view.key} className={`${s.resultRow}${swapping ? ` ${s.leaving}` : ""}`}>
                {/* "Anything else · Normal · reply in 4h": rule · dot + level (the board's style) · reply time. */}
                <p className={s.headline}>
                  <span className="sr-only">Matched rule: </span>{view.text} ·{" "}
                  <span className={s.level}>
                    <span className={`${s.dot} ${s[view.urgency]}`} aria-hidden="true" />
                    <span className={s[`word_${view.urgency}`]}>{urgencyLabel[view.urgency]}</span>
                  </span>{" "}
                  · {replyIn(view.urgency)}
                </p>
                <p className={s.resultNote}>
                  {view.hidden && "Not shown with the current filters. "}The real chatbot reads the whole chat.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
