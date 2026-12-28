import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { ID } from "@shared/types";
import { useCommands } from "../lib/keys";
import { me } from "../lib/me";
import { markIn, recentIds, search, type Hit, type Marked, type SearchEntry } from "../lib/search";
import { navIcons } from "../layout/navIcons";
import { icons } from "./icons";
import { StatusPill } from "./StatusPill";
import s from "./SearchBar.module.css";

/** One line of the panel. `group`: its heading, only before typing. `second`: line 2 of a request or appeal. */
interface Option { id: string; group?: string; label: ReactNode; second?: ReactNode; right?: ReactNode; icon?: ReactNode; hint?: string; off?: string; stay?: boolean; run: () => void }

const SHOWN = 6;

/**
 * The header's search box (Ctrl+K / ⌘K): finds every request and appeal this side can see (lib/search), pages, and
 * the open request's actions. Before typing: recently opened, pages and the shortcuts sheet.
 * Typing: one list, best match first, the first one already selected, so type + Enter opens it.
 * Keyboard: ↑ ↓ to move, Enter to pick, Esc to close.
 */
export function SearchBar({ entries, onOpen, pages, onHelp }: {
  /** Live, the same as the tables. null = still loading, "failed" = couldn't load. */
  entries: SearchEntry[] | null | "failed";
  onOpen: (e: SearchEntry) => void;
  pages: { label: string; icon: ReactNode; go: () => void }[];
  onHelp: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [all, setAll] = useState(false);
  const [active, setActive] = useState(-1);
  const mouse = useRef("");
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

  const typed = text.trim();
  const list = Array.isArray(entries) ? entries : [];
  const actions: Option[] = commands.map((c) => ({ id: c.id, group: "This request", label: c.label, icon: c.icon, hint: c.key, off: c.off, run: c.run }));
  const places: Option[] = pages.map((p) => ({ id: `go-${p.label}`, group: "Go to", label: p.label, icon: p.icon, run: p.go }));
  const help: Option = { id: "help", group: "Help", label: "Keyboard shortcuts", icon: icons.keyboard, hint: "?", run: onHelp };

  const request = (e: SearchEntry, more: Partial<Option> & { hit?: Hit } = {}): Option => {
    const { hit, ...rest } = more;
    return {
      id: `r-${e.row.id}`, icon: e.row.isAppeal ? navIcons.appeals : navIcons.inbox, right: <StatusPill status={e.row.status} />,
      label: hit ? <Bold {...hit.title} /> : e.row.title,
      second: hit?.chat ? <>#{e.row.id} · “<Bold {...hit.chat} />”</> : (
        <>
          {e.row.isAppeal ? "Appeal" : "Request"} · <Bold {...(hit ? markIn(`#${e.row.id}`, typed) : { text: `#${e.row.id}`, marks: [] })} />
          {hit?.because && <> · <b>{hit.because}</b></>}
          {" · "}{e.row.email ? <Bold {...(hit ? markIn(e.row.email, typed) : { text: e.row.email, marks: [] })} /> : "No email"}
        </>
      ),
      run: () => onOpen(e), ...rest,
    };
  };

  const results = (): Option[] => {
    // "go to settings" = "settings"
    const query = typed.replace(/^(go to|open)\s+(?=\S)/i, (m) => (pages.some((p) => p.label.toLowerCase().startsWith(typed.slice(m.length).toLowerCase())) ? "" : m));
    const { hits, name } = search(list, query, [...places, ...actions, help].map((o) => o.label as string));
    const named = (n: 0 | 1) => [...places, ...actions, help].filter((o) => name(o.label as string) === n);
    const found = hits.map((hit) => request(hit.entry, { hit }));
    const exact = hits.filter((h) => h.rank === 0).length; // a request number beats everything
    // A page or action whose name starts with it comes first; one that only has the word in it, after the title matches.
    const titles = hits.filter((h) => h.rank < 20).length;
    return [...found.slice(0, exact), ...named(0), ...found.slice(exact, titles), ...named(1), ...found.slice(titles)];
  };
  const recent = open && !typed ? recentIds(me.agentId).flatMap((id: ID) => list.find((e) => e.row.id === id) ?? []) : [];
  const every = !open ? [] : typed ? results() : [...actions, ...recent.map((e) => request(e, { group: "Recent" })), ...places, help];
  const more = typed && !all && every.length > SHOWN;
  const options: Option[] = more
    ? [...every.slice(0, SHOWN), { id: "all", label: `See all ${every.length} results`, stay: true, run: () => setAll(true) }]
    : every;
  const at = Math.min(active, options.length - 1);
  const message = !typed || every.length > 0 ? null : entries === null ? "Loading requests…" : entries === "failed" ? "Couldn't load the requests. Reload the page to try again." : `Nothing found for “${typed}”`;

  // The selected one stays in view (arrows in a long list).
  useEffect(() => {
    if (open && at >= 0) document.getElementById(`search-opt-${at}`)?.scrollIntoView({ block: "nearest" });
  }, [open, at]);

  function change(value: string) {
    setOpen(true);
    setAll(false);
    setActive(value.trim() ? 0 : -1);
    setText(value);
  }
  function pick(o: Option) {
    if (o.off) return;
    if (o.stay) { o.run(); return; }
    setOpen(false);
    ref.current?.blur();
    setText("");
    o.run();
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return; // Vietnamese typing: Enter and arrows belong to the keyboard then
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      if (options.length) setActive(e.key === "ArrowDown" ? (at + 1) % options.length : at <= 0 ? options.length - 1 : at - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (open && at >= 0 && options[at]) pick(options[at]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      ref.current?.blur();
    }
  }

  return (
    <form role="search" className={s.search} onSubmit={(e) => e.preventDefault()}>
      <label htmlFor="admin-search" className="sr-only">Search requests, appeals, pages and actions</label>
      <span className={s.icon} aria-hidden="true">{icons.search}</span>
      <input
        ref={ref} id="admin-search" type="search" className={s.input} autoComplete="off" spellCheck={false}
        role="combobox" aria-expanded={open} aria-controls="admin-search-panel" aria-autocomplete="list"
        aria-activedescendant={open && at >= 0 ? `search-opt-${at}` : undefined}
        placeholder="Search by customer, problem or number"
        aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
        value={text}
        onChange={(e) => change(e.target.value)}
        onFocus={() => { setOpen(true); setActive(typed ? 0 : -1); }}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {text
        ? <button type="button" className={s.clear} aria-label="Clear search" onMouseDown={(e) => e.preventDefault()} onClick={() => { change(""); ref.current?.focus(); }}>{icons.close}</button>
        : <kbd className={s.kbd} data-kbd-hint aria-hidden="true">{isMac ? "⌘ K" : "Ctrl K"}</kbd>}
      <span className="sr-only" role="status">{open && typed ? message ?? `${every.length} ${every.length === 1 ? "result" : "results"}` : ""}</span>
      {open && (
        // mousedown keeps the focus in the box, so a click on an option isn't lost to its blur.
        <div className={`${s.panel} motion-pop`} data-search-panel onMouseDown={(e) => e.preventDefault()}>
          {message && (
            <div className={s.none}>
              <p>{message}</p>
              {Array.isArray(entries) && <p className={s.tip}>Try a customer email, a request number, or a word like “top-up”</p>}
            </div>
          )}
          <div id="admin-search-panel" role="listbox" aria-label={typed ? "Results" : "Suggestions"}>
            {options.map((o, i) => (
              <div key={o.id} role="presentation">
                {o.group && !typed && options[i - 1]?.group !== o.group && <p className={s.group} aria-hidden="true">{o.group}</p>}
                <div id={`search-opt-${i}`} role="option" aria-selected={i === at} aria-disabled={o.off ? true : undefined}
                  className={`${s.option} ${o.second ? s.two : ""} ${o.stay ? s.all : ""}`} data-option={o.id} onClick={() => pick(o)}
                  // Only when the mouse really moves: a new list under a still mouse keeps the first one selected.
                  onMouseMove={(e) => { const now = `${e.screenX},${e.screenY}`; if (mouse.current !== now) { mouse.current = now; setActive(i); } }}>
                  {o.icon && <span className={s.optIcon} aria-hidden="true">{o.icon}</span>}
                  <span className={s.optText}>
                    <span className={s.optLabel} data-cut>{o.id.startsWith("go-") && <span className={typed ? s.goTo : "sr-only"}>Go to </span>}{o.label}</span>
                    {o.second && <span className={s.second}>{o.second}</span>}
                  </span>
                  {o.right}
                  {o.off ? <span className={s.note}>{o.off}</span> : o.hint && <kbd className={s.key}>{o.hint}</kbd>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}

function Bold({ text, marks }: Marked) {
  if (!marks.length) return <>{text}</>;
  const parts: ReactNode[] = [];
  let from = 0;
  for (const [a, b] of marks) { parts.push(text.slice(from, a), <b key={a}>{text.slice(a, b)}</b>); from = b; }
  return <>{parts}{text.slice(from)}</>;
}
