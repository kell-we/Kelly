/**
 * Opening / closing animation for the chat window. Closing is the exact mirror of opening (same frames played
 * backwards), so the two always match.
 *
 * Opening: the chat button is replaced by the bubble, which starts as the bot itself (same squircle, size,
 * place and colours). It flows out of the corner like soft jelly into the rounded window, its colour going from
 * the bot's colours to a pale indigo/cyan tint that melts away as the conversation shows through. In the last
 * moments, as it settles, the window's border, glow and shadow fade in.
 * Closing (user, 2026-12-10: it felt slow and odd): starts the moment you click, no waiting. The border, glow
 * and shadow fade out as the window starts to gather into the corner, taking on the bot's colours; the real
 * bot only fades in at the very end, when the bubble is already its size (so there's never a bot inside a
 * blob). Then (ChatProvider) the chat button is back, eyes shut for 2 s.
 *
 * The morph: only the window's outline (a clip-path shape) changes; the content never moves or resizes. The
 * outline is ~130 points joined by one smooth curve. Each point travels from its spot on the bot's squircle to
 * its spot on the window's edge (matched by position round the outline), all together, so it grows out of the
 * corner as one clean soft shape; its corners stay wide and round while it grows and tighten to the window's
 * 16px as it settles. Every point moves in one direction only: no wobble, bounce or snapping back.
 *
 * Reduced motion, or a browser without clip-path shapes: the window simply appears / disappears.
 */

const FINAL_RADIUS = 16; // the panel's corner radius (outer edge, see .panel)
// The chat button (SiteLayout .launcher): a squircle (36% corners), 68px, 24px from the right and bottom edges,
// the same as the panel's right/bottom (so it sits in the panel's bottom-right corner). Phones: 58px, 16px.
const BOT = { size: 68, radius: 0.36 };
const BOT_PHONE = { size: 58, radius: 0.36 };
const FRAMES = 40; // keyframes (the browser blends between them); fewer = lighter, still smooth
const SPREAD = 0; // how far behind the farthest point starts (share of the animation); 0 = all together (a staggered start skewed the shape)
const SWELL = 0; // outward swell on the way (share of the shorter side); 0 = none (it lopsided the small bubble)

type Pt = [number, number];

/** The point a share `u` (0–1) of the way round a W×H rectangle with corner radius r, clockwise from the
 *  middle of the top edge. */
function pointAt(u: number, W: number, H: number, r: number): Pt {
  const q = (Math.PI * r) / 2; // length of one corner arc
  const parts: [number, (d: number) => Pt][] = [
    [W / 2 - r, (d) => [W / 2 + d, 0]],
    [q, (d) => { const a = -Math.PI / 2 + d / r; return [W - r + r * Math.cos(a), r + r * Math.sin(a)]; }],
    [H - 2 * r, (d) => [W, r + d]],
    [q, (d) => { const a = d / r; return [W - r + r * Math.cos(a), H - r + r * Math.sin(a)]; }],
    [W - 2 * r, (d) => [W - r - d, H]],
    [q, (d) => { const a = Math.PI / 2 + d / r; return [r + r * Math.cos(a), H - r + r * Math.sin(a)]; }],
    [H - 2 * r, (d) => [0, H - r - d]],
    [q, (d) => { const a = Math.PI + d / r; return [r + r * Math.cos(a), r + r * Math.sin(a)]; }],
    [W / 2 - r, (d) => [r + d, 0]],
  ];
  let d = u * parts.reduce((a, [l]) => a + l, 0);
  for (let i = 0; i < parts.length; i++) {
    const [len, at] = parts[i];
    if (d <= len || i === parts.length - 1) return at(Math.min(d, len));
    d -= len;
  }
  return [W / 2, 0];
}

/** A closed smooth curve through the points (Catmull-Rom as cubic Béziers): same commands every frame. */
function smoothPath(pts: Pt[]): string {
  const f = (n: number) => n.toFixed(2);
  const n = pts.length;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)}`
      + ` ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `path('${d} Z')`;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
/** Soft ease: starts gently, glides, and slows gently into place (no overshoot). The same at both ends, so the
 *  closing (played backwards) also lands softly on the bot instead of hitting it at full speed. */
const soft = (u: number) => (1 - Math.cos(Math.PI * clamp01(u))) / 2;

/** The border, glow and shadow fade in over the morph's last EDGE_MS (closing: fade out over its first). */
const EDGE_MS = 160;

/** The outline's keyframes for a window of W×H, made once per size and kept (opening and closing, and every
 *  later open, reuse them; warmBubble makes them before the first open). */
const frameCache = new Map<string, Keyframe[]>();
function morphFrames(W: number, H: number, phone: boolean, gap: number): Keyframe[] {
  const key = `${W}x${H}:${phone ? 1 : 0}:${gap}`;
  const cached = frameCache.get(key);
  if (cached) return cached;
  // Where the bot sits inside the panel: its bottom-right corner (phones: the full-screen panel's corner, with
  // the button's 16px gap and the bottom safe area).
  const bot = phone ? BOT_PHONE : BOT;
  const botX = W - bot.size - (phone ? 16 : 0), botY = H - bot.size - gap;
  const origin: Pt = [botX + bot.size / 2, botY + bot.size / 2];

  // Points spread evenly round the outline (about every 20px of the finished window's edge).
  const finalLength = 2 * (W + H) - 8 * FINAL_RADIUS + 2 * Math.PI * FINAL_RADIUS;
  const N = Math.max(48, Math.round(finalLength / 20));
  // While it grows, the corners stay wide and round (up to half the shorter side), tightening to the window's
  // 16px only as each part settles, so the outline never forms sharp corners mid-way.
  const wideRadius = 0.9 * Math.min(W, H) / 2;
  const mid: Pt = [W / 2, H / 2];
  const far = Math.max(W, H) * 1.2;
  const swellPx = SWELL * Math.min(W, H);
  const points = Array.from({ length: N }, (_, i) => {
    const u = i / N;
    const [x, y] = pointAt(u, W, H, FINAL_RADIUS);
    const [bx, by] = pointAt(u, bot.size, bot.size, bot.size * bot.radius); // same share round the bot's squircle
    const outAngle = Math.atan2(y - mid[1], x - mid[0]);
    return {
      u,
      from: [botX + bx, botY + by] as Pt,
      out: [Math.cos(outAngle), Math.sin(outAngle)] as Pt, // outward direction for the swell
      delay: SPREAD * Math.min(1, Math.hypot(x - origin[0], y - origin[1]) / far), // nearer the corner = sooner
      swell: 1, // even all round: a smooth, soft swell (uneven amounts made the edge look lumpy)
    };
  });

  const frames: Keyframe[] = [];
  for (let i = 0; i <= FRAMES; i++) {
    const t = i / FRAMES;
    const pts = points.map(({ u, from, out, delay, swell }) => {
      const e = soft((t - delay) / (1 - delay));
      const to = pointAt(u, W, H, FINAL_RADIUS + (wideRadius - FINAL_RADIUS) * Math.pow(1 - e, 1.5));
      const bulge = swellPx * swell * Math.sin(Math.PI * e) * (1 - e * 0.3); // one soft swell, gone at the end
      return [from[0] + (to[0] - from[0]) * e + out[0] * bulge, from[1] + (to[1] - from[1]) * e + out[1] * bulge] as Pt;
    });
    frames.push({ clipPath: smoothPath(pts), offset: t });
  }
  if (frameCache.size > 4) frameCache.clear();
  frameCache.set(key, frames);
  return frames;
}

/** Makes the opening shapes ahead of time, while the chat is still hidden (called when the page is idle), so the
 *  first open only has to play them. Measures the hidden window by showing it invisibly for a moment. */
export function warmBubble(panel: HTMLElement): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const was = panel.hidden;
  if (was) { panel.style.setProperty("display", "flex", "important"); panel.style.visibility = "hidden"; }
  const W = panel.offsetWidth, H = panel.offsetHeight;
  const phone = matchMedia("(max-width: 767px)").matches;
  const gap = phone ? 16 + (parseFloat(getComputedStyle(panel).paddingBottom) || 0) : 0;
  if (was) { panel.style.removeProperty("display"); panel.style.removeProperty("visibility"); }
  if (W && H) morphFrames(W, H, phone, gap);
}

type Parts = {
  panel: HTMLElement;
  tint: HTMLElement | null; // pale indigo/cyan fill
  botTint: HTMLElement | null; // the bot's blue fill (on top of the pale one)
  face: HTMLElement | null; // the bot itself, at the chat button's spot (on top of both)
  ring: HTMLElement | null;
  glow: HTMLElement | null;
};

/** Starts the opening animation; returns a function that stops it (leaving the panel fully shown). */
export const bubbleOpen = (parts: Parts, durationMs = 480) => bubbleMorph(parts, durationMs, false);

/** Starts the closing animation (the opening, backwards): the border undraws, then the window gathers back into
 *  the bot's shape, which it holds. `onDone` runs once it has reached the bot's shape (straight away if there's
 *  no animation), so the panel is only swapped for the chat button then. Returns a function that stops it. */
export const bubbleClose = (parts: Parts, durationMs = 480, onDone?: () => void) => bubbleMorph(parts, durationMs, true, onDone);

function bubbleMorph({ panel, tint, botTint, face, ring, glow }: Parts, durationMs: number, closing: boolean, onDone?: () => void): () => void {
  const skip = () => { onDone?.(); return () => {}; };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !CSS.supports("clip-path", "path('M0 0 L1 1 Z')")) return skip();
  const W = panel.offsetWidth, H = panel.offsetHeight;
  if (!W || !H) return skip();
  const phone = matchMedia("(max-width: 767px)").matches;
  const bot = phone ? BOT_PHONE : BOT;
  const gap = phone ? 16 + (parseFloat(getComputedStyle(panel).paddingBottom) || 0) : 0;
  const frames = morphFrames(W, H, phone, gap);

  // One timeline for everything. Closing plays it backwards from the first frame (no delay), holding the bot's
  // shape until the panel is hidden.
  const morphTiming: KeyframeAnimationOptions = closing
    ? { duration: durationMs, direction: "reverse", fill: "forwards" }
    : { duration: durationMs };
  const edgeFrom = Math.max(0, 1 - EDGE_MS / durationMs); // share of the morph after which the edge shows
  const anims: Animation[] = [panel.animate(frames, { ...morphTiming, easing: "linear" })];
  // Closing: hand over to the chat button only once the shape has really reached the bot's (not on a timer).
  if (onDone) anims[0].finished.then(onDone, () => {});
  // The bot: opening, the bubble starts as the bot itself, which fades into the bubble as it grows; closing, the
  // shrinking bubble fades back into the bot and ends exactly as it (same spot and size as the chat button).
  if (face) {
    // It grows / shrinks with the bubble (stretched from its bottom-right corner to the bubble's width and height, like soft jelly), so
    // closing it is the bubble deflating into the bot rather than a small bot appearing inside a big bubble. It
    // is only seen while the bubble is close to the bot's size.
    const faceFrames: Keyframe[] = [];
    // Only in the first ~12% (the bubble is still about the bot's size), so its shape always matches the bubble's.
    for (const t of [0, 0.03, 0.06, 0.09, 0.12]) {
      const e = soft(t);
      const sx = (bot.size + (W - bot.size) * e) / bot.size;
      const sy = (bot.size + (H - bot.size) * e) / bot.size;
      faceFrames.push({ offset: t, transform: `scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: t <= 0.03 ? 1 : t >= 0.12 ? 0 : 1 - (t - 0.03) / 0.09 });
    }
    faceFrames.push({ offset: 1, transform: faceFrames[faceFrames.length - 1].transform, opacity: 0 });
    face.style.transformOrigin = "100% 100%";
    anims.push(face.animate(faceFrames, morphTiming));
  }
  // Colour: the bot's blue fades into the pale tint in the first half; the pale tint melts away later.
  if (botTint) {
    anims.push(botTint.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.1 }, { opacity: 0, offset: 0.55, easing: "ease-in-out" }, { opacity: 0 }],
      morphTiming,
    ));
  }
  if (tint) {
    anims.push(tint.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0, offset: 0.92, easing: "ease-out" }, { opacity: 0 }],
      morphTiming,
    ));
  }
  // Shadow, border and glow: hidden while the outline moves (they'd be cut off), faded in over the last EDGE_MS
  // (closing: faded out over the first EDGE_MS, as the window starts to shrink).
  const edge = (from: Keyframe, to: Keyframe) => [from, { ...from, offset: edgeFrom, easing: "ease-out" }, to];
  const shadow = getComputedStyle(panel).boxShadow;
  if (shadow && shadow !== "none") {
    const off = shadow.replace(/rgba?\([^)]*\)/g, "rgba(0, 0, 0, 0)");
    anims.push(panel.animate(edge({ boxShadow: off }, { boxShadow: shadow }), morphTiming));
  }
  if (ring) {
    ring.style.removeProperty("--sweep"); // the whole border (no drawing round)
    anims.push(ring.animate(edge({ opacity: 0 }, { opacity: 1 }), morphTiming));
  }
  if (glow) {
    const full = getComputedStyle(glow).opacity || "1";
    anims.push(glow.animate(edge({ opacity: 0 }, { opacity: full }), morphTiming));
  }
  return () => anims.forEach((a) => a.cancel());
}
