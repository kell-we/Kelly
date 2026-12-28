import { useState, type ComponentProps, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { Button } from "@shared/components";
import type { WorkPhase } from "../lib/work";
import { EdgeLight } from "./EdgeLight";
import s from "./WorkButton.module.css";

/**
 * The light on the main button of a page or popup: moves across once (0.6s) when the mouse or keyboard focus arrives,
 * before the click. Pressing stops it, and it doesn't play again until the mouse or focus leaves and comes back.
 * Spread `props` on the button (or link) and add `className`. Not for icons, table rows, menus or disabled buttons.
 */
export function useLight<T extends HTMLElement>(on = true) {
  const [lit, setLit] = useState(false);
  const stop = () => setLit(false);
  return {
    className: on ? s.light : undefined,
    props: on ? {
      "data-light": lit ? "" : undefined,
      onPointerEnter: (e: PointerEvent<T>) => { if (e.pointerType !== "touch") setLit(true); },
      onPointerLeave: stop,
      onPointerDown: stop,
      onFocus: (e: FocusEvent<T>) => { if (e.currentTarget.matches(":focus-visible")) setLit(true); },
      onBlur: stop,
      onAnimationEnd: stop,
    } : {},
    stop,
  };
}

const tick = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);

type Props = Omit<ComponentProps<"button">, "children"> & {
  variant?: "primary" | "secondary";
  /** The main button of this page or popup: gets the light. Default: every primary button. */
  main?: boolean;
  fullWidth?: boolean;
  /** Something is really happening. Leave it out on buttons that never wait. */
  loading?: boolean;
  /** The clear word next to the spinner. */
  loadingLabel?: string;
  /**
   * Solve, Send reply, Send & solve, Add to chatbot (lib/work): instead of the spinner a light runs around the edge while
   * "busy", then the button turns green with a tick and `doneLabel`. null = not pressed.
   */
  phase?: WorkPhase | null;
  /** "Sent", "Solved". */
  doneLabel?: string;
  children: ReactNode;
};

/**
 * The admin's button for real work (Send reply, Escalate, Save…). While it works: a small spinner and a clear word
 * ("Sending…"), and it can't be pressed again. Both texts sit on top of each other and the wider one sets the width,
 * so the button never changes size. Screen readers hear the word and "busy".
 */
export function WorkButton({ variant = "primary", main = variant === "primary", loading, loadingLabel = "Working…", phase, doneLabel = "Done", disabled, className, children, onClick, ...rest }: Props) {
  const edge = phase !== undefined;
  if (edge) loading = phase !== null; // green too: it can't be pressed again
  const done = phase === "done";
  const light = useLight<HTMLButtonElement>(main && !disabled && !loading);
  const label = loading === undefined ? children : (
    <span className={s.stack}>
      <span className={loading ? s.hidden : undefined}>{children}</span>
      <span className={loading && !done ? s.busy : `${s.busy} ${s.hidden}`}>{!edge && <span className={s.spinner} aria-hidden="true" />}{loadingLabel}</span>
      {/* In here and not next to `label`: the shared Button shows only `label` while it works. */}
      {phase === "busy" && <EdgeLight />}
      {edge && <span className={done ? s.busy : `${s.busy} ${s.hidden}`}>{tick}{doneLabel}</span>}
    </span>
  );
  return (
    // The shared Button swaps its text while loading and blocks clicks (a second Enter too). Both texts are in `label`,
    // so it gets the same thing for both.
    <Button {...rest} {...light.props} variant={variant} disabled={disabled} loading={loading} loadingLabel={label as string}
      data-work={phase ?? undefined}
      className={[s.work, light.className, className].filter(Boolean).join(" ")}
      onClick={(e) => { light.stop(); onClick?.(e); }}>
      {label}
    </Button>
  );
}
