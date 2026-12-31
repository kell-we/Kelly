/** eDev's icon: a chat bubble with code brackets. Same style as components/icons (24×24, 2px round outline). */
export function EdevIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5 3h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="m10 7.5-2.5 2.5 2.5 2.5M14 7.5l2.5 2.5-2.5 2.5" />
    </svg>
  );
}
