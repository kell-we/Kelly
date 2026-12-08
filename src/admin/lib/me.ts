import type { AdminViewer } from "@shared/types";

/**
 * Who is using the admin: a partner person or Ecomdy staff. Every admin api call takes this.
 *
 * It's one shared object: signing in (lib/session) changes it in place, so every screen that
 * imported it follows the signed-in person, on either side, without being rewritten.
 * Starts as Hoa at Brightway Ads (fake data) until someone signs in.
 */
export const me = { side: "partner", partnerId: "pt-bright", agentId: "a-hoa" } as AdminViewer;

/** Point `me` at someone else (used by lib/session only). */
export function setMe(next: AdminViewer) {
  for (const key of Object.keys(me)) delete (me as Record<string, unknown>)[key];
  Object.assign(me, next);
}

/** Where this side's admin lives: "/admin" for partners, "/admin/ecomdy" for Ecomdy staff. */
export const basePath = () => (me.side === "ecomdy" ? "/admin/ecomdy" : "/admin");
