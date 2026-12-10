import { useEffect, useRef, type CSSProperties } from "react";
import s from "./BotAvatar.module.css";

interface BotAvatarProps {
  /** Width and height in px. Everything inside scales with it. */
  size?: number;
  /** Soft coloured halo around it (welcome screen, launcher). */
  glow?: boolean;
  /** Eyes look towards the mouse pointer (the floating chat button). */
  followPointer?: boolean;
  /** Resting: eyes shut, holding still (no float, swirl or glance), halo and ground shadow faded out. Used while
   *  the bot turns into the chat window and back, so the bot and the window's bubble look identical at the hand-
   *  over. Changing it closes / opens the eyes smoothly (200ms) and fades the halo. */
  resting?: boolean;
  /** Eyes shut (default: shut while resting). */
  eyesClosed?: boolean;
  className?: string;
}

/**
 * The assistant's face: a soft 3D "squircle" with a slowly swirling body in the company colours (brand blue,
 * electric blue, Ecomdy red) and two glowing eyes that blink and glance now and then. Pure CSS (no image), so it
 * stays sharp at any size. Decorative: aria-hidden. Reduced motion: no swirl, blink, glance or pointer follow.
 */
export function BotAvatar({ size = 40, glow = false, followPointer = false, resting = false, eyesClosed, className }: BotAvatarProps) {
  const eyes = useRef<HTMLSpanElement>(null);
  useLookAtPointer(eyes, followPointer && !resting, size);
  useEyelids(eyes, eyesClosed ?? resting);

  return (
    <span
      className={[s.bot, glow && s.glow, resting && s.resting, className].filter(Boolean).join(" ")}
      style={{ "--s": `${size}px` } as CSSProperties}
      aria-hidden="true"
    >
      <span className={s.float}>
        <span className={s.body} />
        <span className={s.shine} />
        <span className={s.gloss} />
        <span ref={eyes} className={[s.eyes, followPointer && s.following].filter(Boolean).join(" ")}><i /><i /></span>
      </span>
    </span>
  );
}

/**
 * Closes / opens the eyes: each eye squashes to a thin line (scaleY 0.08) and back, 200ms, held while closed.
 * Mounted already closed (e.g. the chat button reappearing as the chat closes): starts shut, no animation.
 * Reduced motion: switches straight away.
 */
function useEyelids(ref: React.RefObject<HTMLElement | null>, closed: boolean) {
  const first = useRef(true);
  useEffect(() => {
    const lids = ref.current ? [...ref.current.querySelectorAll("i")] : [];
    const shut = "scaleY(0.08)", open = "scaleY(1)";
    const instant = first.current || matchMedia("(prefers-reduced-motion: reduce)").matches;
    first.current = false;
    if (!closed && instant) return;
    const anims = lids.map((i) => i.animate(
      closed ? [{ transform: open }, { transform: shut }] : [{ transform: shut }, { transform: open }],
      { duration: instant ? 0 : 200, easing: "ease-in-out", fill: closed ? "forwards" : "none" },
    ));
    return () => anims.forEach((a) => { if (closed) a.cancel(); });
  }, [ref, closed]);
}

/**
 * Moves the eyes towards the pointer, anywhere on the page. The further away the pointer, the further the eyes
 * look (up to ~16% of the face sideways, ~13% up/down), eased each frame so they glide instead of jumping. When the
 * pointer leaves the window the eyes drift back to the centre. Off for reduced motion.
 */
function useLookAtPointer(ref: React.RefObject<HTMLElement | null>, on: boolean, size: number) {
  useEffect(() => {
    const el = ref.current;
    if (!on || !el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const maxX = size * 0.16, maxY = size * 0.13, REACH = 320; // px of pointer distance for a full look
    let tx = 0, ty = 0, x = 0, y = 0, frame = 0;

    const tick = () => {
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      el.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
      frame = Math.abs(tx - x) > 0.05 || Math.abs(ty - y) > 0.05 ? requestAnimationFrame(tick) : 0;
    };
    const aim = (nx: number, ny: number) => { tx = nx; ty = ny; if (!frame) frame = requestAnimationFrame(tick); };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy) || 1, k = Math.min(dist / REACH, 1);
      aim((dx / dist) * k * maxX, (dy / dist) * k * maxY);
    };
    const onLeave = (e: PointerEvent) => { if (!e.relatedTarget) aim(0, 0); };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onLeave);
      cancelAnimationFrame(frame);
      el.style.removeProperty("transform");
    };
  }, [ref, on, size]);
}
