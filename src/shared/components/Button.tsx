import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import s from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "link";

interface Common {
  variant?: ButtonVariant;
  /** Shows the working state, e.g. "Sending…". The button can't be pressed again meanwhile. */
  loading?: boolean;
  /** Label while loading. Default: "Working…" */
  loadingLabel?: string;
  fullWidth?: boolean;
  children: ReactNode;
}

type AsButton = Common & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
/** Pass href to render a real link (anything that goes to another page must be a link). */
type AsLink = Common & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/**
 * WF/Button. Variants: primary, secondary, link. Disabled is a state (`disabled`), not a variant.
 * Wireframe rule: submit buttons stay enabled and validate on click (see Figma A1).
 */
export function Button(props: AsButton | AsLink) {
  const { variant = "primary", loading = false, loadingLabel = "Working…", fullWidth, children, className, ...rest } = props;
  const cls = [s.button, s[variant], fullWidth && s.full, className].filter(Boolean).join(" ");
  const label = loading ? loadingLabel : children;

  if (rest.href !== undefined) {
    const { href, ...linkRest } = rest as AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
    // Internal pages go through the router (no full reload); outside links stay plain <a>.
    return href.startsWith("/") ? (
      <Link {...linkRest} to={href} className={cls}>{label}</Link>
    ) : (
      <a {...linkRest} href={href} className={cls}>{label}</a>
    );
  }

  const { disabled, type = "button", onClick, ...buttonRest } = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button
      {...buttonRest}
      type={type}
      className={cls}
      disabled={disabled}
      // While loading, keep focus on the button (aria-disabled) instead of removing it from tab order.
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={loading ? (e) => e.preventDefault() : onClick}
    >
      {label}
    </button>
  );
}
