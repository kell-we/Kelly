/**
 * Available / Away (user menu). Away = no new requests are assigned to you, and you're not pinged.
 * Auto-assign skips you, and the team leader can't reassign requests to you (lib/owners, lib/store).
 *
 * Kept here, in memory, for everyone (not per signed-in person), so after "Switch user" Mai sees that Hoa is Away.
 * Resets on refresh, like all fake data. The api has nothing for it yet (to ask Kelly when it's real).
 */
import type { ID } from "@shared/types";
import { changed } from "./store";

const away = new Set<ID>();

export const isAway = (agentId: ID | null | undefined) => Boolean(agentId && away.has(agentId));

export function setAway(agentId: ID, on: boolean) {
  if (on) away.add(agentId); else away.delete(agentId);
  changed(); // the Owner filter, assign lists and the avatar dot re-read it
}

/** "Mai · Away" in owner and assign lists. */
export const withAway = (label: string, agentId: ID) => (isAway(agentId) ? `${label} · Away` : label);

/** Why a request can't go to someone who's Away (shown as it is). */
export const awayMessage = (firstName: string) => `${firstName} is Away, so no new requests go to ${firstName}. Pick someone who's available.`;
