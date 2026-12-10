/**
 * The help center's name, in one place. "HiDY" ("Hi" + the "DY" of Ecomdy) is our proposal to the supervisor,
 * who asked us to suggest a name (2026-12-09): change it here and the whole website follows (header, footer,
 * tab titles, the assistant).
 * Shown on the Ecomdy-branded website only. TO CONFIRM: whether chats inside white-label products may show it
 * (partners' customers must never see Ecomdy's brand). No logo yet: set as text in the heading font.
 */
export const SITE_NAME = "HiDY";
/** The assistant goes by the same name ("Hi, I'm HiDY"). */
export const ASSISTANT_NAME = SITE_NAME;

/** Browser tab title: "Page · HiDY". */
export const tabTitle = (page?: string) => (page ? `${page} · ${SITE_NAME}` : SITE_NAME);
