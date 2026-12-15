import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { usePresent } from "../lib/motion";
import s from "./Dropdown.module.css";

export interface DropdownOption {
  value: string;
  label: string;
}

interface DropdownProps {
  /** Visible label above the button, e.g. "Product". */
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  /**
   * List pages' filter row: a small pill showing only the value ("All products ▾").
   * The label is read by screen readers as "<label> filter", not shown. The menu is the same.
   */
  chip?: boolean;
  /** Chip only: show the label before the value ("Type: Chatbot answers ▾"). */
  showLabel?: boolean;
}

/**
 * Admin dropdown (a styled replacement for <select>, whose menu can't be styled).
 * Accessible "select-only combobox" pattern: a button that opens a listbox.
 *
 * Keyboard: Tab to focus · Enter / Space / ↓ / ↑ to open · ↑ ↓ Home End to move ·
 * Enter / Space to pick · Esc to close · Tab closes and moves on · typing a letter jumps to an option.
 * Mouse: click to open, click an option to pick, click outside to close.
 */
export function Dropdown({ label, value, options, onChange, chip = false, showLabel = false }: DropdownProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const buttonId = `${id}-button`;
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-option-${i}`;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // The menu fades out for 100ms after closing (can't be clicked meanwhile; at once with reduced motion).
  const menu = usePresent(open, 100);
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const selected = options[selectedIndex];

  function openMenu(index = selectedIndex) {
    setActive(index);
    setOpen(true);
  }

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  function pick(index: number) {
    const option = options[index];
    if (option && option.value !== value) onChange(option.value);
    close();
  }

  // Move focus into the menu when it opens.
  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  // Keep the highlighted option in view in long lists.
  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  // Close when clicking or tapping outside.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function onButtonKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    // Enter and Space open through the button's own click.
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openMenu();
    }
  }

  function onListKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    const last = options.length - 1;
    switch (e.key) {
      case "ArrowDown": e.preventDefault(); setActive((a) => Math.min(last, a + 1)); return;
      case "ArrowUp": e.preventDefault(); setActive((a) => Math.max(0, a - 1)); return;
      case "Home": e.preventDefault(); setActive(0); return;
      case "End": e.preventDefault(); setActive(last); return;
      case "Enter":
      case " ": e.preventDefault(); pick(active); return;
      case "Escape": e.preventDefault(); close(); return;
      case "Tab": setOpen(false); return; // let focus move on
    }
    // Type-ahead: jump to the next option starting with that letter.
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const ch = e.key.toLowerCase();
      for (let step = 1; step <= options.length; step++) {
        const i = (active + step) % options.length;
        if (options[i].label.toLowerCase().startsWith(ch)) { setActive(i); break; }
      }
    }
  }

  return (
    <div className={s.root} ref={rootRef}>
      <span id={labelId} className={chip ? "sr-only" : "admin-label"}>{chip ? `${label} filter` : label}</span>
      <button
        ref={buttonRef}
        id={buttonId}
        type="button"
        className={chip ? `${s.button} ${s.chip}` : s.button}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={`${labelId} ${buttonId}`}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onButtonKeyDown}
      >
        {chip && showLabel && <span className={s.chipLabel} aria-hidden="true">{label}:</span>}
        {/* Every label sits in the same grid cell (hidden), so the button is as wide as the longest option. */}
        <span className={s.sizer}>
          <span className={s.value} title={selected?.label}>{selected?.label ?? ""}</span>
          {options.map((o) => (
            <span key={o.value} className={s.ghost} aria-hidden="true">{o.label}</span>
          ))}
        </span>
        <svg className={[s.arrow, open && s.arrowOpen].filter(Boolean).join(" ")} width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {menu.item && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-hidden={menu.leaving || undefined}
          className={`${s.menu} ${menu.leaving ? "motion-pop-leave" : "motion-pop"}`}
          aria-labelledby={labelId}
          aria-activedescendant={optionId(active)}
          onKeyDown={onListKeyDown}
          onBlur={(e) => {
            if (!rootRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
          }}
        >
          {options.map((o, i) => {
            const isSelected = i === selectedIndex;
            return (
              <li
                key={o.value}
                id={optionId(i)}
                role="option"
                aria-selected={isSelected}
                className={[s.option, i === active && s.active, isSelected && s.selected].filter(Boolean).join(" ")}
                onMouseMove={() => { if (i !== active) setActive(i); }}
                // Keep focus in the menu so it doesn't close before the click lands.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(i)}
              >
                <span className={s.optionLabel}>{o.label}</span>
                {isSelected && <span className={s.check} aria-hidden="true">✓</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
