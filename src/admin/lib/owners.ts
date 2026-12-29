/**
 * Who owns each request (auto-assign). Every admin screen reads the owner through ownerOf(), never the shared
 * assigneeId field, so the Inbox, Request detail, Overview and notifications always agree.
 *
 * - Start: the owners in lib/requestInfo (assignedTo + assignedBy).
 * - Auto-assign: a request without an owner (new from the chatbot, or its owner was turned off or removed) goes to
 *   the person with the fewest open requests. Urgent requests are given out first. Away, invited, turned-off and
 *   removed people get none. If everyone is Away, someone Away gets it.
 * - Teams never mix: a partner's request goes to that partner's people. Ecomdy's own customers and requests
 *   escalated to Ecomdy go to Ecomdy staff. A partner with nobody active: no owner ("") until lib/store escalates it.
 * - Team leader: Ecomdy has one, and so does each partner company (an Ecomdy Admin chooses who). The only one who can
 *   Reassign, with a reason, and only what their own team handles, to their own team.
 *
 * Status (src/admin only, src/shared is not changed): Open = has an owner who hasn't started;
 * In progress = someone on the team handling it has replied in the chat. See requestStatus in lib/requests.
 * In memory only, like the fake api: reloading the page resets it.
 */
import type { Agent, Conversation, ID } from "@shared/types";
import { firstTeamLeaders, requestInfo, type AssignedBy, type Reassign } from "./requestInfo";
import { isActiveMember } from "./settings";
import { isAway } from "./presence";
import { urgencyOf, urgencyRank } from "./urgencyRules";
import type { Viewer } from "./me";

export interface Owner {
  agentId: ID;
  assignedBy: AssignedBy;
  /** Only when the team leader reassigned it. */
  reassign?: Reassign;
}

/** The team handling the request right now: a partner's id, or null for Ecomdy. */
const teamOf = (c: Conversation): ID | null => (c.handledBy === "partner" ? c.partnerId : null);

const live = new Map<ID, Owner>(
  Object.entries(requestInfo).map(([id, i]) => [id, { agentId: i.assignedTo, assignedBy: i.assignedBy, ...(i.reassign ? { reassign: i.reassign } : {}) }]),
);

/** Every request seen so far, to count how busy each person is. */
const known = new Map<ID, Conversation>();
/** All staff, from the api (lib/store loads it). Empty until then: owners from requestInfo are trusted meanwhile. */
let staff: Agent[] = [];
export const setStaff = (agents: Agent[]) => { staff = agents; };
export const getStaff = () => staff;

/** Counts as open work: not solved, and a real request (the chatbot handed it over). */
export const isWork = (c: Conversation) => c.status !== "solved" && c.status !== "closed" && c.status !== "bot_answering";

/** Open requests this person owns. */
export function openCount(agentId: ID): number {
  let n = 0;
  for (const c of known.values()) if (isWork(c) && live.get(c.id)?.agentId === agentId) n++;
  return n;
}

/** Can this owner keep the request? Open ones need someone who can sign in; solved ones keep their owner's name. */
function fits(o: Owner, c: Conversation): boolean {
  if (!staff.length || !isWork(c)) return true;
  const a = staff.find((x) => x.id === o.agentId);
  return Boolean(a && isActiveMember(a) && a.partnerId === teamOf(c));
}

/** Does this partner have anyone who can own requests? */
export const hasActivePartner = (partnerId: ID) => staff.some((a) => a.partnerId === partnerId && isActiveMember(a));

/** The least busy person on the team handling it, not Away if possible (ties: the order of the team list). */
function pick(c: Conversation, except?: ID): ID {
  const team = staff.filter((a) => a.partnerId === teamOf(c) && isActiveMember(a) && a.id !== except);
  const available = team.filter((a) => !isAway(a.id));
  const people = available.length ? available : team;
  if (!people.length) return teamOf(c) ? "" : leaderId();
  return people.reduce((best, p) => (openCount(p.id) < openCount(best.id) ? p : best)).id;
}

/** Give every request without a fitting owner one, urgent first, then oldest first. Also updates the busy counts. */
export function syncOwners(conversations: Conversation[]) {
  for (const c of conversations) known.set(c.id, c);
  const todo = conversations
    .filter((c) => { const o = live.get(c.id); return !o || !fits(o, c); })
    .sort((a, b) => urgencyRank[urgencyOf(a).urgency] - urgencyRank[urgencyOf(b).urgency] || a.createdAt.localeCompare(b.createdAt));
  for (const c of todo) live.set(c.id, { agentId: pick(c), assignedBy: "auto" });
}

/** The request's owner (auto-assigned on the spot if needed). */
export function ownerOf(c: Conversation): Owner {
  const o = live.get(c.id);
  known.set(c.id, c);
  if (o && fits(o, c)) return o;
  syncOwners([c]);
  return live.get(c.id)!;
}

/** Sets the owner (lib/store and lib/adminApi only: reassign and its Undo, send back). */
export function setOwner(id: ID, owner: Owner) {
  live.set(id, owner);
}

/** Auto-assign this request again, skipping `except` (someone who was turned off or removed). */
export function autoAssign(c: Conversation, except?: ID): Owner {
  known.set(c.id, c);
  const owner: Owner = { agentId: pick(c, except), assignedBy: "auto" };
  live.set(c.id, owner);
  return owner;
}

// ---------- Team leaders ----------

const leaders = new Map<string, ID>(Object.entries(firstTeamLeaders));
/** The team leader of a partner company, or of Ecomdy (null). "" = that company has none right now. */
export const leaderId = (partnerId: ID | null = null): ID => leaders.get(partnerId ?? "ecomdy") ?? "";
/** lib/accounts only: it checks who may choose, and who can be it. "" = nobody. */
export const setLeader = (partnerId: ID | null, id: ID) => { leaders.set(partnerId ?? "ecomdy", id); };
export const isTeamLeader = (v: Viewer) => leaderId(v.side === "partner" ? v.partnerId : null) === v.agentId;

/** Has someone on the team handling it started on it (a reply in the chat)? Open vs In progress. */
export const hasStarted = (c: Conversation): boolean => c.messages.some((m) => {
  if (m.from !== "team") return false;
  const a = staff.find((x) => x.id === m.agentId);
  return !a || a.partnerId === teamOf(c);
});
