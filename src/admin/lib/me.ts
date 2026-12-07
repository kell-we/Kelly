import type { AdminViewer } from "@shared/types";

/**
 * Who is looking at the admin view, until login exists.
 * A partner admin: Hoa at Brightway Ads (fake data). Every admin api call takes this.
 */
export const me: Extract<AdminViewer, { side: "partner" }> = {
  side: "partner",
  partnerId: "pt-bright",
  agentId: "a-hoa",
};
