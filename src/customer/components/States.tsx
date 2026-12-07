import type { ReactNode } from "react";
import { Button } from "@shared/components";
import s from "./States.module.css";

/** Grey skeleton blocks while loading. Screen readers hear "Loading…" instead of the blocks. */
export function Skeleton({ lines = 3, height = 12, block, columns = 1 }: { lines?: number; height?: number; block?: number; columns?: number }) {
  return (
    <div className={s.skeleton} style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
      {block !== undefined
        ? Array.from({ length: lines }, (_, i) => <div key={i} aria-hidden="true" className={s.bar} style={{ height: block }} />)
        : Array.from({ length: lines }, (_, i) => (
            <div key={i} aria-hidden="true" className={s.bar} style={{ height, width: i === lines - 1 ? "60%" : "100%" }} />
          ))}
      <span className="sr-only" role="status">Loading…</span>
    </div>
  );
}

/** Error with Retry. Copy says what happened and what to do, no apology. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className={s.error} role="alert">
      <span>⚠ {message}</span>
      <Button variant="link" onClick={onRetry}>Retry</Button>
    </div>
  );
}

/** Empty / no-results message with one action, so it's never a dead end. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className={s.empty}>
      <p>{children}</p>
      {action}
    </div>
  );
}
