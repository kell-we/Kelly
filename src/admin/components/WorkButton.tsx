import type { ComponentProps, ReactNode } from "react";
import { Button } from "@shared/components";
import s from "./WorkButton.module.css";

type Props = Omit<ComponentProps<"button">, "children"> & {
  variant?: "primary" | "secondary";
  loading?: boolean;
  children: ReactNode;
};

/**
 * A button that does some work (Send reply, Escalate, Save…). While it works, the words stay and a thin light runs
 * along its edge; it can't be pressed again meanwhile. Screen readers hear "busy" (aria-busy, from the shared Button).
 * Reduced motion: a still, solid edge instead of the moving light.
 */
export function WorkButton({ className, children, ...rest }: Props) {
  // The shared Button swaps its text while loading; giving it the same words keeps them.
  return <Button {...rest} className={[s.work, (rest.variant ?? "primary") === "primary" && s.onMain, className].filter(Boolean).join(" ")} loadingLabel={children as string}>{children}</Button>;
}
