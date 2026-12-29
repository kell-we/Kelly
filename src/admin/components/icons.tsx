import type { ReactNode } from "react";

/** Small action icons (24×24 viewBox, 2px round outline, drawn at 16px): the same set as the sidebar and the bell. */
const svg = (d: ReactNode, size = 16) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{d}</svg>
);

export const icons = {
  open: svg(<><path d="M5 12h14M13 6l6 6-6 6" /></>),
  preview: svg(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>),
  more: svg(<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></g>),
  solve: svg(<><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.5 2.5L16 9.5" /></>),
  urgency: svg(<path d="M5 20v-5M12 20V10M19 20V4" />),
  owner: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a8 8 0 0 1 16 0v1" /></>),
  handOff: svg(<><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" /></>),
  due: svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  remind: svg(<><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3" /></>),
  close: svg(<path d="M6 6l12 12M18 6 6 18" />),
  search: svg(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>),
  keyboard: svg(<><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" /></>),
  edit: svg(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>, 14),
  shield: svg(<><path d="M12 3 4 6v6c0 4.6 3.4 7.7 8 9 4.6-1.3 8-4.4 8-9V6Z" /><path d="m9 12 2 2 4-4" /></>),
  mail: svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>),
  turnOff: svg(<><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></>),
  turnOn: svg(<><path d="M12 3v9" /><path d="M6.3 6.8a8 8 0 1 0 11.4 0" /></>),
  remove: svg(<><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>),
  chatbot: svg(<><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M12 4v4M9 14h.01M15 14h.01" /></>),
};
