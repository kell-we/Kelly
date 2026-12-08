import type { AdminViewer } from "@shared/types";

/**
 * Who is using the partner admin. Every admin api call takes this.
 *
 * It's one shared object: signing in (lib/session) changes its partnerId and agentId in place,
 * so every screen that imported it follows the signed-in person without being rewritten.
 * Starts as Hoa at Brightway Ads (fake data) until someone signs in.
 */
export const me: Extract<AdminViewer, { side: "partner" }> = {
  side: "partner",
  partnerId: "pt-bright",
  agentId: "a-hoa",
};
