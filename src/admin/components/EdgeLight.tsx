import type { CSSProperties } from "react";
import s from "./EdgeLight.module.css";

/** The tail, longest and faintest first (% of the way round). They share one front, so together they fade out behind it. */
const TAIL = Array.from({ length: 16 }, (_, i) => 50 - i * 3);

/**
 * A light that runs around the OUTSIDE of a button while it works: bright front, fading tail, one lap in 0.8s
 * (lib/work WORK_MS.lap). Put it inside the button (position: relative, nothing cut off). `round`: around a circle.
 * It sits outside the edge, on the page's own background, so it looks the same on dark and white buttons.
 */
export function EdgeLight({ round = false }: { round?: boolean }) {
  return (
    <svg className={`${s.edge} ${round ? s.round : ""}`} aria-hidden="true" focusable="false" data-edge-light>
      <rect className={s.track} />
      {TAIL.map((len) => <rect key={len} className={s.tail} pathLength={100} style={{ strokeDasharray: `${len} ${100 - len}`, "--len": len } as CSSProperties} />)}
      <rect className={s.front} pathLength={100} style={{ strokeDasharray: "5 95", "--len": 5 } as CSSProperties} />
    </svg>
  );
}
