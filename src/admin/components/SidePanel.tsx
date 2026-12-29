import { useEffect, useId, useRef, type ReactNode } from "react";
import { icons } from "./icons";
import s from "./SidePanel.module.css";

/**
 * A panel that slides in from the right, over the page. On the browser's own <dialog>, like Modal: it keeps focus
 * inside, and puts focus back where it was. Closes with ×, Esc or a click outside.
 * The page behind stays where it is (SidePanel.module.css stops it from scrolling). Full screen on a phone.
 */
export function SidePanel({ open, title, lead, wide = false, onClose, children }: {
  open: boolean; title: string; /** One line under the title. */ lead: string; wide?: boolean; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open === open) return;
    if (open) dialog.showModal(); else dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className={`${s.panel} ${wide ? s.wide : ""}`} aria-labelledby={`${id}-title`} aria-describedby={`${id}-lead`}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className={s.box}>
        <header className={s.head}>
          <div>
            <h2 id={`${id}-title`} className={s.title}>{title}</h2>
            <p id={`${id}-lead`} className={s.lead}>{lead}</p>
          </div>
          <button type="button" className={s.close} aria-label="Close" onClick={onClose}>{icons.close}</button>
        </header>
        <div className={s.body}>{children}</div>
      </div>
    </dialog>
  );
}
