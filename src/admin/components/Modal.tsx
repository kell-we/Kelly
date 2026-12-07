import { useEffect, useId, useRef, type ReactNode } from "react";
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
 */
export function Modal({ open, title, onClose, children, actions }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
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
