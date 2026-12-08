import { useEffect, type RefObject } from "react";

/** Flowing border colours, in order: brand blue, electric blue, near-white, electric, brand, light blue. */
export const FLOW_COLOURS = ["#2f2bc6", "#3d7bff", "#dbe6ff", "#3d7bff", "#2f2bc6", "#7a9cff"];

/**
 * Flowing gradient border at an even speed.
 *
 * A plain rotating conic-gradient turns at a constant *angle*, so on a wide box the colours race
 * along the short sides and crawl along the long ones. Here the colours are placed by *distance
 * along the border* (rounded corners included) and moved by the same distance every frame; each
 * sample point is then turned into its conic angle. The border itself never moves.
 *
 * Performance: the gradient is written straight onto `layers` (empty leaf elements: the border ring and its
 * glow), never as an inherited custom property, so each frame restyles only those two elements. The loop
 * stops while the panel is off screen or the tab is hidden. CSS keeps a static fallback for reduced motion.
 */
export function useFlowBorder(
  ref: RefObject<HTMLElement | null>,
  layers: RefObject<HTMLElement | null>[],
  colours: string[],
  durationMs = 5000,
) {
  useEffect(() => {
    const el = ref.current;
    const targets = layers.map((l) => l.current).filter((l): l is HTMLElement => !!l);
    if (!el || targets.length === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const palette = colours.map(toRgb);
    const SAMPLES = 64; // enough for a smooth gradient on a ~800px panel (fewer = cheaper per frame)
    let w = 0, h = 0, r = 0;
    const measure = () => {
      w = el.offsetWidth;
      h = el.offsetHeight;
      r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);

    let frame = 0;
    let running = false;
    const start = performance.now();
    const play = () => { if (!running) { running = true; frame = requestAnimationFrame(draw); } };
    const pause = () => { running = false; cancelAnimationFrame(frame); };
    // Only animate while the panel is on screen.
    const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? play() : pause()));
    io.observe(el);

    const draw = (now: number) => {
      if (!running) return;
      const shift = ((now - start) % durationMs) / durationMs; // 0..1, one lap per duration
      const stops: string[] = [];
      for (let k = 0; k <= SAMPLES; k++) {
        const f = k / SAMPLES; // fraction of the perimeter, starting top-centre, clockwise
        const angle = k === SAMPLES ? 360 : angleAt(f, w, h, r);
        stops.push(`${colourAt(palette, f - shift)} ${angle.toFixed(2)}deg`);
      }
      const gradient = `conic-gradient(from 0deg, ${stops.join(", ")})`;
      for (const target of targets) target.style.backgroundImage = gradient;
      frame = requestAnimationFrame(draw);
    };

    return () => {
      pause(); io.disconnect(); ro.disconnect();
      for (const target of targets) target.style.removeProperty("background-image");
    };
  }, [ref, colours, durationMs]); // layers: a fixed list of refs
}

/** Conic angle (0deg = up, clockwise) of the point at fraction f of a rounded rectangle's perimeter. */
function angleAt(f: number, w: number, h: number, r: number): number {
  const sw = w - 2 * r, sh = h - 2 * r, arc = (Math.PI / 2) * r;
  // Clockwise from top-centre: half top, arc, right, arc, bottom, arc, left, arc, half top.
  const segs = [sw / 2, arc, sh, arc, sw, arc, sh, arc, sw / 2];
  let d = f * (2 * sw + 2 * sh + 4 * arc);
  let x = 0, y = 0; // relative to the centre, y pointing down
  const hw = w / 2, hh = h / 2;
  const corner = (cx: number, cy: number, a0: number, t: number) => {
    const a = a0 + (r > 0 ? t / r : 0); // arc length / radius = angle turned
    x = cx + r * Math.cos(a); y = cy + r * Math.sin(a);
  };
  for (let i = 0; i < segs.length; i++) {
    const len = segs[i];
    if (d <= len || i === segs.length - 1) {
      const t = Math.min(d, len);
      switch (i) {
        case 0: x = t; y = -hh; break;
        case 1: corner(hw - r, -hh + r, -Math.PI / 2, t); break;
        case 2: x = hw; y = -hh + r + t; break;
        case 3: corner(hw - r, hh - r, 0, t); break;
        case 4: x = hw - r - t; y = hh; break;
        case 5: corner(-hw + r, hh - r, Math.PI / 2, t); break;
        case 6: x = -hw; y = hh - r - t; break;
        case 7: corner(-hw + r, -hh + r, Math.PI, t); break;
        case 8: x = -hw + r + t; y = -hh; break;
      }
      break;
    }
    d -= len;
  }
  const deg = (Math.atan2(x, -y) * 180) / Math.PI; // 0 = up, clockwise
  return (deg + 360) % 360;
}

type Rgb = [number, number, number];

/** Colour at fraction f of a looping palette (evenly spaced, wraps back to the first colour). */
function colourAt(palette: Rgb[], f: number): string {
  const n = palette.length;
  const p = (((f % 1) + 1) % 1) * n;
  const i = Math.floor(p);
  const t = (1 - Math.cos((p - i) * Math.PI)) / 2; // ease between colours: a smooth wave, no visible kinks
  const a = palette[i % n], b = palette[(i + 1) % n];
  const c = a.map((v, j) => Math.round(v + (b[j] - v) * t));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}

function toRgb(hex: string): Rgb {
  const v = parseInt(hex.replace("#", ""), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
