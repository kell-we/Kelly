/**
 * Who owns each request (auto-assign). Every admin screen reads the owner through ownerOf(), never the shared
 * assigneeId field, so the Inbox, Request detail, Overview and notifications always agree.
 *
 * - Start: the owners in lib/requestInfo (assignedTo + assignedBy).
 * - Auto-assign: a request with no owner on the side handling it (new from the chatbot, or just escalated to
 *   Ecomdy) goes to the person on that side with the fewest open requests. Urgent requests are given out first.
 *   Away, invited and removed people get none. If everyone is Away, the team leader gets it (never empty).
 * - Sides never mix: a partner request is owned by that partner's staff; Ecomdy's customers and partner requests
 *   escalated to Ecomdy are owned by Ecomdy staff. The other side only ever sees "Ecomdy team".
 * - Team leader (one per side, lib/requestInfo): the only one who can Reassign, with a reason.
 *
 * Status (src/admin only, src/shared is not changed): Open = has an owner who hasn't started;
 * In progress = someone on the handling side has replied in the chat. See requestStatus in lib/requests.
 * In memory only, like the fake api: reloading the page resets it.
 */
import type { AdminViewer, Agent, Conversation, ID } from "@shared/types";
import { requestInfo, teamLeaders, type AssignedBy, type Reassign } from "./requestInfo";
import { isActiveMember } from "./settings";
import { isAway } from "./presence";
import { urgencyOf, urgencyRank } from "./urgencyRules";

export interface Owner {
  agentId: ID;
  assignedBy: AssignedBy;
  /** Only when a team leader reassigned it. */
  reassign?: Reassign;
}

/** "ecomdy" or a partner id: whose staff can own it. */
export type Side = "ecomdy" | ID;

/** The side handling the request right now. */
export const sideOf = (c: Conversation): Side => (c.handledBy === "ecomdy" || !c.partnerId ? "ecomdy" : c.partnerId);
export const sideOfViewer = (v: AdminViewer): Side => (v.side === "ecomdy" ? "ecomdy" : v.partnerId);
const sideOfAgent = (a: Agent): Side => (a.team === "ecomdy" ? "ecomdy" : a.partnerId ?? "");

const live = new Map<ID, Owner>(
  Object.entries(requestInfo).map(([id, i]) => [id, { agentId: i.assignedTo, assignedBy: i.assignedBy, ...(i.reassign ? { reassign: i.reassign } : {}) }]),
);

/** Every request seen so far (all sides), to count how busy each person is. */
const known = new Map<ID, Conversation>();
/** All staff, from the api (lib/store loads it). Empty until then: owners from requestInfo are trusted meanwhile. */
let staff: Agent[] = [];
export const setStaff = (agents: Agent[]) => { staff = agents; };

/** Counts as open work: not solved, and a real request (the chatbot handed it over). */
const isWork = (c: Conversation) => c.status !== "solved" && c.status !== "closed" && c.status !== "bot_answering";

/** Open requests this person owns on their side. */
export function openCount(agentId: ID): number {
  let n = 0;
  for (const c of known.values()) if (isWork(c) && live.get(c.id)?.agentId === agentId) n++;
  return n;
}

/** Is this owner on the side handling the request? */
function fits(o: Owner, c: Conversation): boolean {
  const a = staff.find((x) => x.id === o.agentId);
  return a ? sideOfAgent(a) === sideOf(c) : staff.length === 0;
}

/** People on this side who can get new requests: joined, not removed, not Away. */
export function assignable(side: Side, except?: ID): Agent[] {
  const team = staff.filter((a) => sideOfAgent(a) === side && isActiveMember(a) && a.id !== except);
  const available = team.filter((a) => !isAway(a.id));
  return available.length ? available : team;
}

/** The least busy person on this side (ties: the order of the team list). The leader if nobody else can. */
function pick(side: Side, except?: ID): ID {
  const people = assignable(side, except);
  if (!people.length) return teamLeaders[side] ?? except ?? "";
  return people.reduce((best, p) => (openCount(p.id) < openCount(best.id) ? p : best)).id;
}

/** Give every request without a fitting owner one, urgent first, then oldest first. Also updates the busy counts. */
export function syncOwners(conversations: Conversation[]) {
  for (const c of conversations) known.set(c.id, c);
  const todo = conversations
    .filter((c) => { const o = live.get(c.id); return !o || !fits(o, c); })
    .sort((a, b) => urgencyRank[urgencyOf(a).urgency] - urgencyRank[urgencyOf(b).urgency] || a.createdAt.localeCompare(b.createdAt));
  for (const c of todo) live.set(c.id, { agentId: pick(sideOf(c)), assignedBy: "auto" });
}

/** The request's owner. Always someone (auto-assigned on the spot if needed). */
export function ownerOf(c: Conversation): Owner {
  const o = live.get(c.id);
  known.set(c.id, c);
  if (o && fits(o, c)) return o;
  syncOwners([c]);
  return live.get(c.id)!;
}

/** Sets the owner (lib/store only: reassign, send back, auto-assign after an escalation or removal). */
export function setOwner(id: ID, owner: Owner) {
  live.set(id, owner);
}

/** Auto-assign this request again on its side, skipping `except` (e.g. a removed teammate). */
export function autoAssign(c: Conversation, except?: ID): Owner {
  known.set(c.id, c);
  const owner: Owner = { agentId: pick(sideOf(c), except), assignedBy: "auto" };
  live.set(c.id, owner);
  return owner;
}

/** The side's team leader. */
export const leaderOf = (side: Side): ID | null => teamLeaders[side] ?? null;
export const isTeamLeader = (v: AdminViewer) => leaderOf(sideOfViewer(v)) === v.agentId;

/** Has the side handling it started on it (a reply in the chat from one of its staff)? Open vs In progress. */
export function hasStarted(c: Conversation): boolean {
  const side = sideOf(c);
  return c.messages.some((m) => {
    if (m.from !== "team") return false;
    const a = staff.find((x) => x.id === m.agentId);
    return a ? sideOfAgent(a) === side : staff.length === 0;
  });
}
