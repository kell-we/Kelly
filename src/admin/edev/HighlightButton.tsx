import { useEffect, useRef, useState } from "react";
import { EdevIcon } from "./EdevIcon";
import s from "./EdevPanel.module.css";

const MAX = 300;

/** The highlighted words, without buttons, icons and text only screen readers get. "" = nothing to ask about. */
function highlighted(): { text: string; box: DOMRect } | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const start = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
  if (!start?.closest("[data-edev-text]") || start.closest("[data-edev-off]")) return null;
  const copy = document.createElement("div");
  copy.append(range.cloneContents());
  copy.querySelectorAll("[data-edev-off], .sr-only, [aria-hidden=true], button, svg, textarea").forEach((x) => x.remove());
  const parts: string[] = [];
  for (const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT); walker.nextNode();) parts.push(walker.currentNode.textContent ?? "");
  const text = parts.join(" ").replace(/\s+/g, " ").trim();
  if (text.length < 2) return null;
  const lines = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
  const box = lines[0] ?? range.getBoundingClientRect();
  return { text: text.length > MAX ? `${text.slice(0, MAX).trimEnd()}…` : text, box };
}

/**
 * Highlight text inside [data-edev-text] and "Explain" and "Ask eDev" pop up above it. Tab goes to them. Never in the reply box
 * ([data-edev-off], and a text box's own selection isn't part of the page's).
 */
export function HighlightButton({ onExplain, onAsk }: { onExplain: (text: string) => void; onAsk: (text: string) => void }) {
  const [at, setAt] = useState<{ text: string; x: number; y: number; below: boolean } | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const shown = useRef(false);
  shown.current = at !== null;

  useEffect(() => {
    let timer = 0;
    let mouseDown = false;
    const look = () => {
      const h = highlighted();
      if (!h || h.box.bottom < 64 || h.box.top > window.innerHeight) { setAt(null); return; }
      const below = h.box.top < 64 + 48; // no room under the top bar
      const x = Math.min(window.innerWidth - 110, Math.max(110, h.box.left + Math.min(h.box.width, 240) / 2));
      setAt({ text: h.text, x, y: below ? h.box.bottom + 8 : h.box.top - 8, below });
    };
    const later = (ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(look, ms); };
    const down = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[data-edev-highlight]")) { mouseDown = true; setAt(null); } };
    const up = () => { if (mouseDown) { mouseDown = false; later(10); } };
    // Keyboard and touch highlighting: once it stands still.
    const change = () => { if (window.getSelection()?.isCollapsed) { window.clearTimeout(timer); setAt(null); } else if (!mouseDown) later(250); };
    const scroll = () => setAt(null);
    const key = (e: KeyboardEvent) => {
      // It's drawn at the end of the page, so Tab from the highlighted text goes straight to it.
      if (e.key === "Tab" && !e.shiftKey && shown.current && !popup.current?.contains(document.activeElement)) {
        e.preventDefault();
        popup.current?.querySelector("button")?.focus({ preventScroll: true });
      }
      if (e.key === "Escape" && shown.current && !e.defaultPrevented) { e.preventDefault(); setAt(null); }
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    document.addEventListener("selectionchange", change);
    document.addEventListener("scroll", scroll, true);
    document.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      document.removeEventListener("selectionchange", change);
      document.removeEventListener("scroll", scroll, true);
      document.removeEventListener("keydown", key);
    };
  }, []);

  if (!at) return null;
  const pick = (then: (text: string) => void) => { setAt(null); window.getSelection()?.removeAllRanges(); then(at.text); };
  return (
    <div ref={popup} data-edev-highlight role="group" aria-label="Highlighted text" className={`${s.highlight} ${at.below ? s.highlightBelow : ""}`} style={{ left: at.x, top: at.y }}
      onMouseDown={(e) => e.preventDefault()}> {/* keeps the text highlighted until the click */}
      <button type="button" className={s.highlightButton} onClick={() => pick(onExplain)}>Explain</button>
      <button type="button" className={s.highlightButton} onClick={() => pick(onAsk)}><EdevIcon size={14} /> Ask eDev</button>
    </div>
  );
}
