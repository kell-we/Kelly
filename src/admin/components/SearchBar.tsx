import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useCommands } from "../lib/keys";
import { icons } from "./icons";
import s from "./SearchBar.module.css";

interface Option { id: string; group: string; label: string; icon?: ReactNode; hint?: string; off?: string; run: () => void }

/**
 * The header's search box (Ctrl+K / ⌘K). On the Inbox, typing filters the list as you go. Its panel also offers
 * actions for the open request, "Go to" pages and the shortcuts sheet, so everything is one box away.
 * On other pages typing doesn't jump away: Enter (the first option) searches the Inbox.
 * Keyboard: ↑ ↓ to move, Enter to pick, Esc to clear, then close.
 */
export function SearchBar({ onInbox, query, onQuery, pages, onHelp }: {
  onInbox: boolean;
  /** ?q= on the Inbox. */
  query: string;
  onQuery: (q: string) => void;
  pages: { label: string; icon: ReactNode; go: () => void }[];
  onHelp: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  // The box keeps its own text: the address (?q=) can lag behind fast typing. It follows the address when not in use
  // (Clear filters, Back, another page).
  const [text, setText] = useState(query);
  useEffect(() => { if (document.activeElement !== ref.current) setText(query); }, [query, onInbox]);
  const [active, setActive] = useState(-1);
  const commands = useCommands();
  const isMac = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || e.altKey || e.shiftKey || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      if (document.querySelector("dialog[open]")) return; // a dialog is on top: finish that first
      ref.current?.focus();
      ref.current?.select();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const fits = (label: string) => words.every((w) => label.toLowerCase().includes(w));
  const options: Option[] = [
    ...(words.length && !onInbox ? [{ id: "search", group: "Search", label: `Search requests for “${text.trim()}”`, icon: icons.search, hint: "Enter", run: () => onQuery(text.trim()) }] : []),
    ...commands.filter((c) => fits(c.label)).map((c) => ({ id: c.id, group: "This request", label: c.label, icon: c.icon, hint: c.key, off: c.off, run: c.run })),
    ...pages.filter((p) => fits(`Go to ${p.label}`)).map((p) => ({ id: `go-${p.label}`, group: "Go to", label: p.label, icon: p.icon, run: p.go })),
    ...(fits("Keyboard shortcuts") ? [{ id: "help", group: "Help", label: "Keyboard shortcuts", icon: icons.keyboard, hint: "?", run: onHelp }] : []),
  ];
  const at = Math.min(active, options.length - 1);
  const show = open && options.length > 0;

  function change(value: string) {
    setOpen(true);
    // Typing on another page: Enter searches. On the Inbox the list already follows, so nothing is picked for you.
    setActive(value.trim() && !onInbox ? 0 : -1);
    setText(value);
    if (onInbox) onQuery(value);
  }
  function pick(o: Option) {
    if (o.off) return;
    setOpen(false);
    ref.current?.blur();
    if (!onInbox) setText("");
    o.run();
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!show) { setOpen(true); return; }
      setActive(e.key === "ArrowDown" ? (at + 1) % options.length : at <= 0 ? options.length - 1 : at - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (show && at >= 0) pick(options[at]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (text) change(""); else { setOpen(false); ref.current?.blur(); }
    }
  }

  return (
    <form role="search" className={s.search} onSubmit={(e) => e.preventDefault()}>
      <label htmlFor="admin-search" className="sr-only">Search requests, pages and actions</label>
      <span className={s.icon} aria-hidden="true">{icons.search}</span>
      <input
        ref={ref} id="admin-search" type="search" className={s.input} autoComplete="off"
        role="combobox" aria-expanded={show} aria-controls="admin-search-panel" aria-autocomplete="list"
        aria-activedescendant={show && at >= 0 ? `search-opt-${at}` : undefined}
        placeholder={open ? "Search requests, pages or actions" : "Search requests…"}
        aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
        value={text}
        onChange={(e) => change(e.target.value)}
        onFocus={() => { setOpen(true); setActive(-1); }}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {!text && <kbd className={s.kbd} data-kbd-hint aria-hidden="true">{isMac ? "⌘ K" : "Ctrl K"}</kbd>}
      {show && (
        // mousedown keeps the focus in the box, so a click on an option isn't lost to its blur.
        <div id="admin-search-panel" role="listbox" aria-label="Suggestions" className={`${s.panel} motion-pop`} onMouseDown={(e) => e.preventDefault()}>
          {options.map((o, i) => (
            <div key={o.id} className={s.item}>
              {options[i - 1]?.group !== o.group && <p className={s.group} aria-hidden="true">{o.group}</p>}
              <div id={`search-opt-${i}`} role="option" aria-selected={i === at} aria-disabled={o.off ? true : undefined}
                className={s.option} data-option={o.id} onMouseMove={() => setActive(i)} onClick={() => pick(o)}>
                <span className={s.optIcon} aria-hidden="true">{o.icon}</span>
                <span className={s.optLabel}>{o.group === "Go to" && <span className="sr-only">Go to </span>}{o.label}</span>
                {o.off ? <span className={s.note}>{o.off}</span> : o.hint && <kbd className={s.key}>{o.hint}</kbd>}
              </div>
            </div>
          ))}
        </div>
      )}
    </form>
  );
}
