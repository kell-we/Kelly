import type { ButtonHTMLAttributes } from "react";
import s from "./Chip.module.css";

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Set for chips that toggle (filters). Leave undefined for one-tap suggestions (A4 issue chips). */
  selected?: boolean;
}

/** WF/Chip. Quick-reply / issue-type suggestion. */
export function Chip({ selected, className, type = "button", ...rest }: ChipProps) {
  return (
    <button
      type={type}
      className={[s.chip, className].filter(Boolean).join(" ")}
      aria-pressed={selected}
      {...rest}
    />
  );
}
