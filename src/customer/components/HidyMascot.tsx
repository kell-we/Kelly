import { useId, type Ref } from "react";
import s from "./HidyMascot.module.css";

/**
 * The HiDY robot (vector redraw of the mascot in the Ecomdy login picture, the same one as in the
 * "How it works" video). Head only, no shadow or sparks, so it reads at small sizes. Blinks now and then;
 * still with reduced motion. Decorative: hidden from screen readers.
 */
export function HidyMascot({ size = 32, className, eyesRef, eyesClassName, fill = false }: {
  size?: number; className?: string;
  /** For BotAvatar: the eyes group (two rects), to close them or move them towards the pointer. */
  eyesRef?: Ref<SVGGElement>; eyesClassName?: string;
  /** Fill the parent's width instead of a fixed size. */
  fill?: boolean;
}) {
  const k = useId().replace(/:/g, "");
  return (
    <svg viewBox="18 30 206 158" width={fill ? "100%" : (size * 206) / 158} height={fill ? undefined : size} className={[s.mascot, className].filter(Boolean).join(" ")} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${k}h`} cx="40%" cy="30%" r="80%"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".7" stopColor="#EEF0FA" /><stop offset="1" stopColor="#C9CDEA" /></radialGradient>
        <radialGradient id={`${k}r`} cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#FF5A78" /><stop offset=".55" stopColor="#FF003B" /><stop offset="1" stopColor="#B8002B" /></radialGradient>
        <linearGradient id={`${k}v`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B1876" /><stop offset="1" stopColor="#0B0A2E" /></linearGradient>
        <radialGradient id={`${k}l`} cx="35%" cy="30%" r="70%"><stop offset="0" stopColor="#5B7CFF" /><stop offset="1" stopColor="#1B1876" /></radialGradient>
      </defs>
      <ellipse cx="40" cy="122" rx="20" ry="32" fill={`url(#${k}r)`} />
      <ellipse cx="200" cy="122" rx="20" ry="32" fill={`url(#${k}r)`} />
      <ellipse cx="120" cy="120" rx="84" ry="74" fill={`url(#${k}h)`} />
      <rect x="58" y="92" width="124" height="74" rx="34" fill={`url(#${k}v)`} />
      <rect x="58" y="92" width="124" height="74" rx="34" fill="none" stroke="#3D7BFF" strokeOpacity=".55" strokeWidth="2.5" />
      <g ref={eyesRef} className={eyesClassName ?? s.eyes}>
        <rect x="90" y="110" width="16" height="34" rx="8" fill="#BFE3FF" />
        <rect x="134" y="110" width="16" height="34" rx="8" fill="#BFE3FF" />
      </g>
      <path d="M44 78 Q120 40 196 78" fill="none" stroke="#B8002B" strokeWidth="6" strokeLinecap="round" />
      <circle cx="92" cy="62" r="25" fill={`url(#${k}l)`} stroke={`url(#${k}r)`} strokeWidth="10" />
      <circle cx="148" cy="62" r="25" fill={`url(#${k}l)`} stroke={`url(#${k}r)`} strokeWidth="10" />
      <ellipse cx="84" cy="54" rx="7" ry="4" fill="#fff" opacity=".7" />
      <ellipse cx="140" cy="54" rx="7" ry="4" fill="#fff" opacity=".7" />
      <path d="M206 140 Q204 176 160 176" fill="none" stroke="#E5E7EB" strokeWidth="5" strokeLinecap="round" />
      <rect x="138" y="168" width="28" height="16" rx="8" fill={`url(#${k}r)`} />
    </svg>
  );
}
