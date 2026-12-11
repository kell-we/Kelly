import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@shared/components";
import type { ID } from "@shared/types";
import { categoryTabs } from "../lib/library";
import { FALLBACK_RULE_ID, urgencyLabel, urgencyOrder, type Urgency, type UrgencyRule } from "../lib/urgencyRules";
import s from "./RulesBoard.module.css";

/** Column titles: the reply time comes from the column, so cards don't repeat it. */
export const columnTitle: Record<Urgency, string> = {
  urgent: "Urgent · reply in 1h",
  normal: "Normal · 4h",
  low: "Low · 24h",
};

const categoryName = (r: UrgencyRule) => categoryTabs.find((c) => c.id === r.category)?.label ?? "Other";

/**
 * Chatbot knowledge → Urgency rules, as a board: one column per urgency (Urgent, Normal, Low).
 * Admins change a rule's urgency by dragging its card to another column, or with the card's "⋯" menu
 * (Move to…: the keyboard way). Agents see the same board without the menu and without dragging.
 */
export function RulesBoard({ rules, matchedThisWeek, isAdmin, searching, highlightId, onEdit, onMove, onDelete, onAdd }: {
  /** This side's rules, with the category tab and search applied. */
  rules: UrgencyRule[];
  matchedThisWeek: (r: UrgencyRule) => number;
  isAdmin: boolean;
  /** A search is on: an empty column says nothing matches, not "No rules yet". */
  searching: boolean;
  /** "Test a message": the rule the message matched. */
  highlightId: ID | null;
  onEdit: (r: UrgencyRule) => void;
  onMove: (r: UrgencyRule, to: Urgency) => void;
  onDelete: (r: UrgencyRule) => void;
  onAdd: (u: Urgency) => void;
}) {
  const [dragId, setDragId] = useState<ID | null>(null);
  const [overCol, setOverCol] = useState<Urgency | null>(null);

  // Bring the matched card into view.
  useEffect(() => {
    if (highlightId) document.getElementById(`rule-card-${highlightId}`)?.scrollIntoView({ block: "nearest" });
  }, [highlightId]);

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
        const cards = rules.filter((r) => r.urgency === u);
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
              <span className={`${s.pill} ${s[u]}`}>{columnTitle[u]}</span>
              <span className={s.count} aria-label={`${cards.length} ${cards.length === 1 ? "rule" : "rules"}`}>{cards.length}</span>
            </h2>
            {cards.length === 0 ? (
              <div className={s.empty}>
                <p>{searching ? "No rules match your search." : "No rules yet"}</p>
                {isAdmin && !searching && (
                  <Button variant="secondary" className={s.small} onClick={() => onAdd(u)}>Add rule</Button>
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
                    highlighted={r.id === highlightId}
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

function RuleCard({ rule, matched, isAdmin, highlighted, dragging, onDragStart, onDragEnd, onEdit, onMove, onDelete }: {
  rule: UrgencyRule;
  matched: number;
  isAdmin: boolean;
  highlighted: boolean;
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
      className={[s.card, isAdmin && s.draggable, highlighted && s.highlight, dragging && s.isDragging].filter(Boolean).join(" ")}
      draggable={isAdmin}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", rule.id); onDragStart(); }}
      onDragEnd={onDragEnd}
      aria-current={highlighted ? "true" : undefined}
    >
      <div className={s.cardTop}>
        <p className={s.ruleText}>{rule.text}</p>
        {isAdmin && <CardMenu rule={rule} isDefault={isDefault} onEdit={onEdit} onMove={onMove} onDelete={onDelete} />}
      </div>
      <div className={s.tags}>
        <span className={s.tag}>{categoryName(rule)}</span>
        {isDefault && <span className={s.tag} title="Used when no other rule matches">Default</span>}
      </div>
      <p className={s.matched}>Matched {matched} {matched === 1 ? "request" : "requests"} this week</p>
      {highlighted && <span className="sr-only">Matches the test message.</span>}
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

  // Focus goes back to the "⋯" button; a moved card re-renders in its new column, so the button is new there.
  const pick = (fn: () => void) => () => { setOpen(false); fn(); };

  return (
    <div className={s.menuRoot} ref={rootRef}>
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

/**
 * "Test a message" (prototype): type what a customer might write and see which rule it matches.
 * Simple keyword matching (lib/urgencyRules previewMatch); the real chatbot reads the whole chat.
 */
export function TestMessage({ value, onChange, onPreview, result, hidden }: {
  value: string;
  onChange: (v: string) => void;
  onPreview: () => void;
  /** The matched rule, once Preview was pressed. */
  result: UrgencyRule | null;
  /** The matched card is filtered out of the board by the category tab or search. */
  hidden: boolean;
}) {
  const id = useId();
  function submit(e: FormEvent) {
    e.preventDefault();
    if (value.trim()) onPreview();
  }
  return (
    <form className={s.test} onSubmit={submit} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className={s.testTitle}>Test a message</h2>
      <div className={s.testRow}>
        <label htmlFor={`${id}-input`} className="sr-only">Customer message</label>
        <input id={`${id}-input`} className={s.testInput} value={value} placeholder="Type a customer message to preview…"
          onChange={(e) => onChange(e.target.value)} />
        <Button type="submit" variant="secondary" className={s.small} disabled={!value.trim()}>Preview</Button>
      </div>
      {result && (
        <p className={s.result} role="status">
          Matches: <strong>{result.text}</strong> <span aria-hidden="true">→</span><span className="sr-only">, </span>
          <span className={`${s.pill} ${s[result.urgency]}`}>{columnTitle[result.urgency]}</span>
          {hidden && <span className={s.hiddenNote}>Not shown with the current filters.</span>}
        </p>
      )}
      <p className={s.testNote}>Preview only. The real chatbot reads the whole chat.</p>
    </form>
  );
}
