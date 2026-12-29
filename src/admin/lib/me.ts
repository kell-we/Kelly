import type { AdminViewer, ID } from "@shared/types";

/** One admin, two types of account: Ecomdy staff, or a partner's person (who only gets their own company's data). */
export type Viewer = AdminViewer;

/**
 * Who is using the admin. Every admin api call takes this.
 *
 * It's one shared object: signing in (lib/session) changes it in place, so every screen that
 * imported it follows the signed-in person. Starts as Linh (fake data) until someone signs in.
 */
export const me = { side: "ecomdy", agentId: "a-linh" } as Viewer;

/** lib/session only. `partnerId` null = Ecomdy staff. */
export function setMe(agentId: ID, partnerId: ID | null) {
  Object.assign(me, { side: partnerId ? "partner" : "ecomdy", agentId, partnerId: partnerId ?? undefined });
}

export const isPartner = () => me.side === "partner";

/** Where the admin pages live, for both types of account (so no company name in it). The Inbox is this address itself. */
export const BASE_PATH = "/admin/app";
/** Before partners could see it. Old links still work (AdminApp). */
export const OLD_BASE_PATH = "/admin/ecomdy";
export const INBOX_PATH = BASE_PATH;
export const OVERVIEW_PATH = `${BASE_PATH}/overview`;
/** The sign-in page. */
export const SIGN_IN_PATH = "/admin";
