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
  mode: "flow" | "radiate" = "flow",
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
      const t = ((now - start) / durationMs) * 2 * Math.PI; // radiate: one "beat" per duration
      const stops: string[] = [];
      for (let k = 0; k <= SAMPLES; k++) {
        const f = k / SAMPLES; // fraction of the perimeter, starting top-centre, clockwise
        const angle = k === SAMPLES ? 360 : angleAt(f, w, h, r);
        const colour = mode === "radiate" ? rampAt(palette, radiance(f, t)) : colourAt(palette, f - shift);
        stops.push(`${colour} ${angle.toFixed(2)}deg`);
      }
      const gradient = `conic-gradient(from 0deg, ${stops.join(", ")})`;
      for (const target of targets) target.style.backgroundImage = gradient;
      frame = requestAnimationFrame(draw);
    };

    return () => {
      pause(); io.disconnect(); ro.disconnect();
      for (const target of targets) target.style.removeProperty("background-image");
    };
  }, [ref, colours, durationMs, mode]); // layers: a fixed list of refs
}

/** Conic angle (0deg = up, clockwise) of the point at fraction f of a rounded rectangle's perimeter. */
export function angleAt(f: number, w: number, h: number, r: number): number {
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

/**
 * Radiate mode: brightness (0..1) at fraction f of the outline at time t. A mix of soft waves with different
 * lengths, speeds and directions (two drift one way, one the other, one swells in place), so patches of
 * colour brighten and fade in different places instead of one band running round. Whole numbers of waves
 * per lap, so the start/end of the outline join without a seam.
 */
function radiance(f: number, t: number): number {
  const a = 2 * Math.PI * f;
  const v =
    0.34 * Math.sin(2 * a + 0.55 * t) +
    0.28 * Math.sin(3 * a - 0.8 * t + 1.3) +
    0.24 * Math.sin(5 * a + 0.4) * Math.sin(1.3 * t + 0.7) +
    0.18 * Math.sin(a - 0.35 * t + 2.1);
  return Math.min(1, Math.max(0, 0.5 + v / 1.6));
}

/** Colour at position v (0..1) along a palette used as a ramp (first colour = 0, last = 1), eased. */
function rampAt(palette: Rgb[], v: number): string {
  const p = v * (palette.length - 1);
  const i = Math.min(Math.floor(p), palette.length - 2);
  const t = (1 - Math.cos((p - i) * Math.PI)) / 2;
  const a = palette[i], b = palette[i + 1];
  const c = a.map((x, j) => Math.round(x + (b[j] - x) * t));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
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

/**
 * Intro: the border ring draws itself once, clockwise from the top-left corner, at an even speed along the
 * border (any panel size: distance round the rounded rectangle is turned into conic angles, like the flow),
 * then the glow flashes brighter and settles back. Drives the --sweep / --sweep-from properties that mask the
 * ring (CSS). Returns a cancel function.
 */
export function sweepBorder(panel: HTMLElement, ring: HTMLElement, glow: HTMLElement | null, durationMs = 1100): () => void {
  const w = panel.offsetWidth, h = panel.offsetHeight;
  const r = Math.min(parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0, w / 2, h / 2);
  const sw = w - 2 * r, sh = h - 2 * r, arc = (Math.PI / 2) * r;
  const total = 2 * sw + 2 * sh + 4 * arc;
  const fStart = 1 - (sw / 2 + arc / 2) / total; // middle of the top-left corner (fractions start at top centre)
  const from = angleAt(fStart, w, h, r);
  ring.style.setProperty("--sweep-from", `${from}deg`);
  ring.style.setProperty("--sweep", "0deg");
  if (glow) glow.style.opacity = "0";

  let frame = 0;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min((now - start) / durationMs, 1);
    const a = t >= 1 ? 360 : ((angleAt((fStart + t) % 1, w, h, r) - from + 360) % 360);
    ring.style.setProperty("--sweep", `${(a + t * 12).toFixed(2)}deg`); // +12deg by the end: the soft edge clears
    if (t < 1) { frame = requestAnimationFrame(step); return; }
    // Full circle: flash brighter, then back to normal.
    ring.animate(
      [{ filter: "none" }, { filter: "brightness(1.35) saturate(1.3)" }, { filter: "none" }],
      { duration: 900, easing: "ease-in-out" },
    );
    if (glow) {
      glow.style.opacity = "0.35"; // its normal strength (the page's intro CSS keeps it hidden until now)
      glow.animate(
        // Quick rise (~400ms) to the peak, then a slow fade (~2s) back to normal.
        [{ opacity: 0, easing: "ease-out" }, { opacity: 0.85, offset: 0.16, easing: "ease-in-out" }, { opacity: 0.35 }],
        { duration: 2400 },
      );
    }
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

/** The reverse of sweepBorder: the ring "undraws" itself back to the top-left corner at an even speed, leaving
 *  it hidden (--sweep 0deg). No flash. Used when the chat window closes (the mirror of its opening). */
export function unsweepBorder(panel: HTMLElement, ring: HTMLElement, durationMs = 450): () => void {
  const w = panel.offsetWidth, h = panel.offsetHeight;
  const r = Math.min(parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0, w / 2, h / 2);
  const sw = w - 2 * r, sh = h - 2 * r, arc = (Math.PI / 2) * r;
  const total = 2 * sw + 2 * sh + 4 * arc;
  const fStart = 1 - (sw / 2 + arc / 2) / total;
  const from = angleAt(fStart, w, h, r);
  ring.style.setProperty("--sweep-from", `${from}deg`);
  let frame = 0;
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min((now - start) / durationMs, 1);
    const left = 1 - t; // share of the ring still drawn
    const a = left >= 1 ? 360 : ((angleAt((fStart + left) % 1, w, h, r) - from + 360) % 360);
    ring.style.setProperty("--sweep", `${(left <= 0 ? 0 : a + left * 12).toFixed(2)}deg`);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
