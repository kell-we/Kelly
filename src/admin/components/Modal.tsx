import { useEffect, useId, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "../lib/motion";
import s from "./Modal.module.css";

interface ModalProps {
  open: boolean;
  title: string;
  /** Called on Esc, the × button, or a click on the dark backdrop. */
  onClose: () => void;
  children: ReactNode;
  /** Buttons, right-aligned at the bottom. */
  actions: ReactNode;
}

/**
 * Small admin modal on the browser's own <dialog>: it keeps focus inside, closes on Esc,
 * and puts focus back where it was when it closes.
 *
 * Motion: opens with the backdrop fading in (200ms) and the box fading in from 0.97 (250ms).
 * Closing never waits: the real modal closes at once (focus goes back, the page works again), then the same
 * box stays 150ms as a non-modal, inert, unclickable copy that fades and shrinks away, with a fading backdrop.
 */
export function Modal({ open, title, onClose, children, actions }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      dialog.classList.remove(s.closing);
      dialog.inert = false;
      if (dialog.open && !dialog.matches(":modal")) dialog.close(); // still fading out from last time
      if (!dialog.open) dialog.showModal();
      // A field marked data-autofocus gets the cursor (e.g. the reason, when the choice is already made).
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
      return;
    }
    if (!dialog.open) return;
    dialog.close(); // focus returns now
    if (prefersReducedMotion()) return;
    const returned = document.activeElement as HTMLElement | null;
    dialog.inert = true; // never focusable or clickable while it fades
    dialog.classList.add(s.closing);
    dialog.show();
    if (document.activeElement !== returned) returned?.focus({ preventScroll: true }); // show() took it away
    const t = window.setTimeout(() => {
      dialog.classList.remove(s.closing);
      dialog.close();
      dialog.inert = false;
    }, 150);
    return () => window.clearTimeout(t);
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={s.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className={s.box}>
        <header className={s.header}>
          <h2 id={titleId} className={s.title}>{title}</h2>
          <button type="button" className={s.close} aria-label="Close" onClick={onClose}>×</button>
        </header>
        <div className={s.body}>{children}</div>
        <footer className={s.actions}>{actions}</footer>
      </div>
    </dialog>
  );
}
