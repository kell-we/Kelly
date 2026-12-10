import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { usePresent } from "../lib/motion";
import s from "./UserMenu.module.css";

export interface SwitchPerson {
  id: string;
  firstName: string;
  /** "Admin" / "Agent" */
  roleLabel: string;
  away: boolean;
}

interface UserMenuProps {
  name: string;
  role: string;
  email?: string;
  /** Under the email: "Brightway Ads · Admin" or "Ecomdy · Agent". */
  orgLine?: string;
  away: boolean;
  onSetAway: (away: boolean) => void;
  /** Partner side only: Ecomdy staff use their Lark account. */
  onChangePassword?: () => void;
  /** Prototype: other people on the SAME side (never the other side). */
  people: SwitchPerson[];
  onSwitch: (id: string) => void;
  onSignOut: () => void;
}

/**
 * The name in the header bar. Click it for a menu: who you are, Status (Available / Away),
 * Change password (partners), Switch user (prototype), Sign out.
 * The avatar dot shows the status: green = Available, grey = Away.
 * Keyboard: Enter / Space / ↓ opens it, ↑ ↓ Home End move, Esc closes it, Tab moves on.
 */
export function UserMenu({ name, role, email, orgLine, away, onSetAway, onChangePassword, people, onSwitch, onSignOut }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  // The menu fades out for 100ms after closing (can't be clicked meanwhile; at once with reduced motion).
  const menu = usePresent(open, 100);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const statusText = away ? "Away" : "Available";

  const items = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role^='menuitem']") ?? [])];

  useEffect(() => {
    if (!open) return;
    // Focus the status you're in, so ↑ ↓ start from there.
    (items().find((el) => el.getAttribute("aria-checked") === "true") ?? items()[0])?.focus();
    const onDown = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function onMenuKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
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

  /** Run a menu action and close the menu. */
  const pick = (fn: () => void) => () => { setOpen(false); fn(); };

  return (
    <div className={s.root} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={s.button}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); } }}
      >
        <span className={s.avatarWrap} aria-hidden="true">
          <span className={s.avatar}>{name.charAt(0)}</span>
          <span className={`${s.dot} ${away ? s.dotAway : s.dotOn}`} title={statusText} />
        </span>
        <span className={s.text}>
          <span className={s.name}>{name}<span className="sr-only">, {statusText}</span></span>
          <span className={s.role}>{role}</span>
        </span>
        <svg className={`${s.arrow} ${open ? s.arrowOpen : ""}`} width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {menu.item && (
        <div id={`${id}-menu`} ref={menuRef} role="menu" aria-label={`${name}'s menu`} aria-hidden={menu.leaving || undefined}
          className={`${s.menu} ${menu.leaving ? "motion-pop-leave" : "motion-pop"}`} onKeyDown={onMenuKey}>
          {/* Who you are (not a menu item) */}
          <div className={s.info} role="none">
            <p className={s.infoName}>{name}</p>
            {email && <p className={s.infoMeta}>{email}</p>}
            <p className={s.infoMeta}>{orgLine ?? role}</p>
          </div>

          <div className={s.group} role="group" aria-labelledby={`${id}-status`}>
            <p id={`${id}-status`} className={s.groupLabel} role="none">Status</p>
            <button type="button" role="menuitemradio" aria-checked={!away} className={s.item} onClick={pick(() => onSetAway(false))}>
              <span className={`${s.dot} ${s.dotInline} ${s.dotOn}`} aria-hidden="true" />Available
            </button>
            <button type="button" role="menuitemradio" aria-checked={away} className={s.item}
              aria-describedby={`${id}-away-hint`} onClick={pick(() => onSetAway(true))}>
              <span className={`${s.dot} ${s.dotInline} ${s.dotAway}`} aria-hidden="true" />Away
            </button>
            <p id={`${id}-away-hint`} className={s.hint} role="none">Away: no new requests are assigned to you, and you're not pinged.</p>
          </div>

          {onChangePassword && (
            <div className={s.group} role="none">
              <button type="button" role="menuitem" className={s.item} onClick={pick(onChangePassword)}>Change password</button>
            </div>
          )}

          {people.length > 0 && (
            <div className={s.group} role="group" aria-labelledby={`${id}-switch`}>
              <p id={`${id}-switch`} className={s.groupLabel} role="none">
                Switch user <span className={s.proto}>Prototype</span>
              </p>
              {people.map((p) => (
                <button key={p.id} type="button" role="menuitem" className={s.item} onClick={pick(() => onSwitch(p.id))}>
                  {p.firstName}
                  <span className={s.itemMeta}>{p.roleLabel}{p.away ? " · Away" : ""}</span>
                </button>
              ))}
            </div>
          )}

          <div className={s.group} role="none">
            <button type="button" role="menuitem" className={s.item} onClick={pick(onSignOut)}>Sign out</button>
          </div>
        </div>
      )}
    </div>
  );
}
