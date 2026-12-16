import { useEffect, useRef } from "react";
import { WELCOME_TIMING as T } from "../lib/welcome";

/**
 * The welcome's animation (200 × 130, inline SVG), played once after a real sign-in. Timeline from when it appears:
 *   0 – 1.3s     3 dots orbit the centre (radii 42 / 38 / 34, evenly spaced, about 1.2 turns), in 3 shades of the main colour.
 *   1.3 – 1.75s  they spiral in and line up in a row (13px apart), shrinking to r 4 and turning white, while a chat
 *                bubble in the main colour pops open around them (scale 0 → 1, small overshoot: CSS, Login.module.css).
 *   1.75s on     the dots bounce like a typing indicator (up 4.5px, 0.85s loop, 0.15s apart) until the screen leaves.
 * Colours come from var(--color-main) (color-mix), so they follow the org's main colour. Decorative: aria-hidden.
 * `still` (reduced motion): the bubble with 3 white dots in a row, nothing moves.
 */
const CX = 100, CY = 63;
const RADII = [42, 38, 34];
/** How much of the main colour each dot has while orbiting: light, mid, full. Mixed with white. */
const SHADES = [35, 65, 100];
const GAP = 13;
const TURNS = 1.2;
const BOUNCE = { loop: 850, stagger: 150, height: 4.5 };

const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const fillFor = (pct: number) => `color-mix(in srgb, var(--color-main) ${pct.toFixed(1)}%, #ffffff)`;
const rowX = (i: number) => CX + (i - 1) * GAP;

export function WelcomeAnimation({ still, className, bubbleClassName }: { still?: boolean; className?: string; bubbleClassName?: string }) {
  const dots = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    if (still) return;
    let frame = 0;
    const start = performance.now();
    const endOrbit = T.orbit, endMerge = T.orbit + T.merge;
    const tick = (now: number) => {
      const t = now - start;
      dots.current.forEach((dot, i) => {
        if (!dot) return;
        const base = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
        let x: number, y: number, r: number, mix: number;
        if (t < endOrbit) {
          // Orbit: eased so it starts and settles smoothly.
          const a = base + TURNS * 2 * Math.PI * easeInOut(t / endOrbit);
          x = CX + RADII[i] * Math.cos(a);
          y = CY + RADII[i] * Math.sin(a);
          r = 6;
          mix = SHADES[i];
        } else if (t < endMerge) {
          // Spiral in: keep turning a little while the radius shrinks, then settle into the row.
          const p = easeOut(clamp01((t - endOrbit) / T.merge));
          const a = base + TURNS * 2 * Math.PI + 0.35 * 2 * Math.PI * p;
          const sx = CX + RADII[i] * (1 - p) * Math.cos(a);
          const sy = CY + RADII[i] * (1 - p) * Math.sin(a);
          x = sx + (rowX(i) - sx) * p;
          y = sy + (CY - sy) * p;
          r = 6 - 2 * p;
          mix = SHADES[i] * (1 - p);
        } else {
          // Typing: each dot rises and falls in the first part of its loop, then rests.
          const phase = (((t - endMerge - i * BOUNCE.stagger) % BOUNCE.loop) + BOUNCE.loop) % BOUNCE.loop / BOUNCE.loop;
          const lift = phase < 0.6 ? Math.sin((Math.PI * phase) / 0.6) * BOUNCE.height : 0;
          x = rowX(i);
          y = CY - lift;
          r = 4;
          mix = 0;
        }
        dot.setAttribute("cx", x.toFixed(2));
        dot.setAttribute("cy", y.toFixed(2));
        dot.setAttribute("r", r.toFixed(2));
        dot.style.fill = fillFor(mix);
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [still]);

  return (
    <svg className={className} width="200" height="130" viewBox="0 0 200 130" fill="none" aria-hidden="true" focusable="false">
      {/* Chat bubble: 64 × 34, fully rounded, small tail at the bottom left. Pops open at 1.3s (CSS). */}
      <g className={bubbleClassName}>
        <rect x={CX - 32} y={CY - 17} width="64" height="34" rx="17" style={{ fill: "var(--color-main)" }} />
        <path d={`M${CX - 24} ${CY + 12} L${CX - 29} ${CY + 24} L${CX - 12} ${CY + 15} Z`} style={{ fill: "var(--color-main)" }} />
      </g>
      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          ref={(el) => { dots.current[i] = el; }}
          cx={still ? rowX(i) : CX + RADII[i] * Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / 3)}
          cy={still ? CY : CY + RADII[i] * Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / 3)}
          r={still ? 4 : 6}
          style={{ fill: fillFor(still ? 0 : SHADES[i]) }}
        />
      ))}
    </svg>
  );
}
