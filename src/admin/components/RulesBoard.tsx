import { useEffect, useId, useLayoutEffect, useRef, useState, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import type { ID } from "@shared/types";
import { categoryTabs } from "../lib/library";
import { Button } from "@shared/components";
import {
  FALLBACK_RULE_ID, hoursFor, hoursLabel, scopeOfViewer, urgencyLabel, urgencyOrder, type Urgency, type UrgencyRule,
} from "../lib/urgencyRules";
import { me } from "../lib/me";
import s from "./RulesBoard.module.css";
import { NOT_USED_TEXT } from "./NotUsedTag";

/** "reply in 1h": the reply time comes from the column (this side's Settings → Reply time per urgency), so cards don't repeat it. */
const replyIn = (u: Urgency) => `reply in ${hoursLabel(hoursFor(scopeOfViewer(me), u))}`;
/** After a move: "Moved to Urgent · requests matching this rule now reply in 1h". */
export const movedLine = (u: Urgency) =>
  `Moved to ${urgencyLabel[u]} · requests matching this rule now reply in ${hoursLabel(hoursFor(scopeOfViewer(me), u))}`;

/** Example phrases shown on a card; the rest become "+N more". */
const MAX_EXAMPLES = 2;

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
      className={[s.card, s[`card_${rule.urgency}`], isDefault && s.default, isAdmin && s.draggable, flashing && `${s.flash} ${s[`flash_${rule.urgency}`]}`, dragging && s.isDragging].filter(Boolean).join(" ")}
      // Focusable, so keyboard users get the same highlight as hover (and reach the "⋯" menu inside).
      tabIndex={0}
      draggable={isAdmin}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", rule.id); onDragStart(); }}
      onDragEnd={onDragEnd}
    >
      <div className={s.cardTop}>
        <p className={s.ruleText}>{rule.text}</p>
        {isAdmin && <CardMenu rule={rule} isDefault={isDefault} onEdit={onEdit} onMove={onMove} onDelete={onDelete} />}
      </div>
      {/* Up to 2 things a customer might write that trigger it, as small grey chips on one line; the rest as "+1 more". */}
      {rule.examples && rule.examples.length > 0 && <ExampleChips examples={rule.examples} />}
      {/* Category (the same one its tab counts it under) · real matches from this side's requests this week. */}
      <p className={s.meta}>
        {categoryName(rule)}{isDefault && <span title="Used when nothing else matches"> · Default</span>} ·{" "}
        <span title="Requests that matched this rule in the last 7 days">
          {matched === 0 ? <span className={s.notUsed}>{NOT_USED_TEXT}</span> : `Matched ${matched} ${matched === 1 ? "request" : "requests"} this week`}
        </span>
      </p>
    </li>
  );
}

const CHIP_GAP = 4;
const CHIP_PAD = 16; // 8px each side
const MORE_PAD = 4; // "+1 more": 2px each side
let canvas: HTMLCanvasElement | null = null;
const textWidth = (text: string, font: string) => {
  const ctx = (canvas ??= document.createElement("canvas")).getContext("2d");
  if (!ctx) return 0;
  ctx.font = font;
  return Math.ceil(ctx.measureText(text).width) + 1; // +1: rounding slack
};
/** As many whole words of `text` as fit in `room` px (chip padding included), then "…". Never cuts a word. */
function fitWords(text: string, room: number, font: string): string {
  if (textWidth(text, font) + CHIP_PAD <= room) return text;
  const words = text.split(" ");
  while (words.length > 1) {
    words.pop();
    const cut = `${words.join(" ").replace(/[,.;:?!]+$/, "")}…`;
    if (textWidth(cut, font) + CHIP_PAD <= room) return cut;
  }
  return `${words[0]}…`; // a single long word: keep it whole (the chip clips at the card edge)
}

/**
 * Up to 2 example chips, always on ONE line, never cut mid-word:
 * the 2nd shows only if it fits whole; otherwise it's counted in "+N more".
 * If even the 1st doesn't fit (with "+N more"), it's shortened to whole words + "…" (full text on hover).
 */
function ExampleChips({ examples }: { examples: string[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [fit, setFit] = useState<{ second: boolean; first: string }>({ second: examples.length > 1, first: examples[0] });

  useLayoutEffect(() => {
    const ul = ref.current;
    if (!ul) return;
    const check = () => {
      const chip = ul.querySelector("li");
      if (!chip) return;
      const width = ul.clientWidth;
      const font = getComputedStyle(chip).font;
      const more = (k: number) => (k > 0 ? CHIP_GAP + textWidth(`+${k} more`, font) + MORE_PAD : 0);
      const w1 = textWidth(examples[0], font) + CHIP_PAD;
      const both = examples.length > 1
        && w1 + CHIP_GAP + textWidth(examples[1], font) + CHIP_PAD + more(examples.length - MAX_EXAMPLES) <= width;
      const first = both ? examples[0] : fitWords(examples[0], width - more(examples.length - 1), font);
      setFit((f) => (f.second === both && f.first === first ? f : { second: both, first }));
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(ul);
    document.fonts?.ready.then(check);
    return () => ro.disconnect();
  }, [examples]);

  const shown = fit.second ? 2 : 1;
  const hidden = examples.length - shown;
  return (
    <ul ref={ref} className={s.examples} aria-label="For example">
      <li className={s.exampleChip} title={examples[0]} aria-label={examples[0]}>{fit.first}</li>
      {fit.second && <li className={s.exampleChip}>{examples[1]}</li>}
      {hidden > 0 && <li className={s.moreExamples} title={examples.slice(shown).join(" · ")}>+{hidden} more</li>}
    </ul>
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

/** A preview to show. `key` changes when the matched rule changes, so a new result fades in. */
export interface PreviewShown { key: number; rule: UrgencyRule; hidden: boolean }

/**
 * "Test a message" (prototype): one line under the category chips, as high as the search box. Type what a
 * customer might write, press Enter or Test, and see which rule it matches (lib/urgencyRules previewMatch).
 * The result is one line under the input: "● Urgent · matched 'Payment charged twice or failed' · reply in 1h",
 * or "Anything else · Normal · reply in 4h" when no rule matches. Test also outlines the matched card on the board.
 * The real chatbot reads the whole chat (said to screen readers only).
 */
export function TestMessage({ value, onChange, onTest, result }: {
  value: string;
  onChange: (v: string) => void;
  onTest: () => void;
  result: PreviewShown | null;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault(); // Enter in the input submits too
    if (value.trim()) onTest();
    else inputRef.current?.focus(); // nothing to test yet: go to the box
  }

  const r = result?.rule;
  const isDefault = r?.id === FALLBACK_RULE_ID;
  return (
    <form className={s.test} onSubmit={submit} role="search" aria-label="Test a customer message">
      <div className={s.testRow}>
        {/* ✦ as an SVG, so it always shows (no font needed). */}
        <svg className={s.testIcon} viewBox="0 0 16 16" aria-hidden="true">
          <path fill="currentColor" d="M8 0c.5 4.3 3.7 7.5 8 8-4.3.5-7.5 3.7-8 8-.5-4.3-3.7-7.5-8-8 4.3-.5 7.5-3.7 8-8z" />
        </svg>
        <label htmlFor={`${id}-input`} className="sr-only">Test a customer message</label>
        <input ref={inputRef} id={`${id}-input`} className={s.testInput} value={value} placeholder="Test a customer message…"
          aria-describedby={`${id}-note`} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
        <Button type="submit" variant="secondary" className={s.testButton}>Test</Button>
      </div>
      <span id={`${id}-note`} className="sr-only">Preview only. The real chatbot reads the whole chat.</span>
      <div role="status">
        {r && (
          <p key={result.key} className={s.result}>
            {isDefault && <>{r.text} · </>}
            <span className={s.level}>
              <span className={`${s.dot} ${s[r.urgency]}`} aria-hidden="true" />
              <span className={s[`word_${r.urgency}`]}>{urgencyLabel[r.urgency]}</span>
            </span>
            {!isDefault && <> · matched ‘{r.text}’</>} · {replyIn(r.urgency)}
            {result.hidden && <span className={s.resultHidden}> · not shown with the current filters</span>}
          </p>
        )}
      </div>
    </form>
  );
}
