import { useEffect, useRef, type CSSProperties } from "react";
import { HidyMascot } from "./HidyMascot";
import s from "./BotAvatar.module.css";

interface BotAvatarProps {
  /** Width and height of the box in px. The mascot fills its width and sits in the middle. */
  size?: number;
  /** Soft coloured halo around it (welcome screen, launcher). */
  glow?: boolean;
  /** Eyes look towards the mouse pointer (the floating chat button). */
  followPointer?: boolean;
  /** Resting: eyes shut, holding still (no float or blink), halo and ground shadow faded out. Used while the bot
   *  turns into the chat window and back. Changing it closes / opens the eyes smoothly (200ms) and fades the halo. */
  resting?: boolean;
  /** Eyes shut (default: shut while resting). */
  eyesClosed?: boolean;
  className?: string;
}

/**
 * The assistant's face: the HiDY mascot (user, 2026-12-17: "change all to the actual mascot"; replaces the old
 * blue blob). It floats gently with a soft ground shadow, blinks now and then, and can look towards the pointer.
 * Decorative: aria-hidden. Reduced motion: no float, blink or pointer follow.
 */
export function BotAvatar({ size = 40, glow = false, followPointer = false, resting = false, eyesClosed, className }: BotAvatarProps) {
  const eyes = useRef<SVGGElement>(null);
  useLookAtPointer(eyes, followPointer && !resting);
  useEyelids(eyes, eyesClosed ?? resting);

  return (
    <span
      className={[s.bot, glow && s.glow, resting && s.resting, className].filter(Boolean).join(" ")}
      style={{ "--s": `${size}px` } as CSSProperties}
      aria-hidden="true"
    >
      <span className={s.float}>
        <HidyMascot fill eyesRef={eyes} eyesClassName={[s.eyes, followPointer && s.following].filter(Boolean).join(" ")} />
      </span>
    </span>
  );
}

/**
 * Closes / opens the eyes: each eye squashes to a thin line (scaleY 0.08) and back, 200ms, held while closed.
 * Mounted already closed: starts shut, no animation. Reduced motion: switches straight away.
 */
function useEyelids(ref: React.RefObject<SVGGElement | null>, closed: boolean) {
  const first = useRef(true);
  useEffect(() => {
    const lids = ref.current ? [...ref.current.querySelectorAll("rect")] : [];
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
 * Moves the eyes towards the pointer, anywhere on the page, inside the visor. The further away the pointer, the
 * further the eyes look, eased each frame so they glide. Distances are in the drawing's own units (the visor is
 * 124 wide), so it works at any size. When the pointer leaves the window the eyes drift back. Off for reduced motion.
 */
function useLookAtPointer(ref: React.RefObject<SVGGElement | null>, on: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!on || !el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const maxX = 14, maxY = 8, REACH = 320; // drawing units; px of pointer distance for a full look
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
  }, [ref, on]);
}
