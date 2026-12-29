/**
 * "Recent activity" on the Overview: a fake activity api, in the same style as the shared fake api.
 *
 * - getActivity(viewer, { limit }) resolves after 400ms. To test the error state, in the browser console (dev):
 *   activity.fail(true) → every call fails until activity.fail(false). (Sticky on purpose: React's dev double-run
 *   would swallow a one-shot "fail next".) activity.setDelay(3000) → a long loading state.
 * - addActivity(event) puts a new event on top. lib/store calls it after every admin action
 *   (Reassign, Send reply, Internal note, Ask for more info, Solve, Escalate, Send back, Unblock, Keep block, auto-escalation);
 *   Request detail calls it after "Add to chatbot answers".
 * - Seed events: ~17 real ones from the fake data (real request ids, people, times), built once from the api
 *   when the app loads, so every time matches the request it points to.
 *
 * Privacy (decided once, when the event happens, from the request at that moment):
 * - A partner sees only its own requests' events, never an appeal of a block Ecomdy placed, and never Ecomdy's internal
 *   work (assign, notes). Ecomdy's replies, solves and send-backs show as "Ecomdy".
 * - Ecomdy sees only its own requests (incl. appeals of blocks it placed) and partner requests escalated to it
 *   (from the moment they were escalated, plus the send-back itself). Nothing from before the escalation.
 * In memory only, like the fake api: reloading the page resets it.
 */
import { useSyncExternalStore } from "react";
import { api } from "./adminApi";
import type { AdminViewer, Agent, Conversation, ID } from "@shared/types";
import { ECOMDY_TEAM, isAppeal, isEscalated, isShown, requestPath, requestTitle } from "./requests";

export type ActivityType =
  | "new_request"      // the chatbot passed it to the team
  | "assigned"
  | "replied"
  | "note"             // internal note
  | "asked_info"       // Ask for more info
  | "solved"
  | "added_to_chatbot" // Add to chatbot answers
  | "escalated"        // a partner person escalated it
  | "auto_escalated"   // late → escalated by the system
  | "sent_back"        // Ecomdy → partner
  | "unblocked"
  | "kept_blocked";

/** Who did it. */
export type ActivityActor = { kind: "person"; agentId: ID } | { kind: "chatbot" } | { kind: "system" };

/** What addActivity takes. `time` defaults to now. */
export interface NewActivity {
  type: ActivityType;
  actor: ActivityActor;
  requestId: ID;
  requestTitle: string;
  /** The partner the request belongs to; null = an Ecomdy customer. */
  partnerId: ID | null;
  /** Who may see it (see "Privacy" above). Use audienceFor() to work it out. */
  visibleTo: { partner: boolean; ecomdy: boolean };
  /** "assigned" to someone else than the actor. */
  assigneeId?: ID;
  time?: string;
}

interface StoredActivity extends NewActivity { id: ID; time: string }

/** One row as a viewer sees it. */
export interface ActivityEvent {
  id: ID;
  type: ActivityType;
  /** "Hoa", "Chatbot", "System", or "Ecomdy" (Ecomdy staff, seen by a partner). */
  actor: string;
  actorKind: "person" | "team" | "chatbot" | "system";
  /** The signed-in person did it. */
  isMe: boolean;
  requestId: ID;
  requestTitle: string;
  /** Partner name: only on Ecomdy's side (a partner never needs its own name). */
  partner: string | null;
  time: string;
  /** "assigned" to someone else: their name. */
  assignee?: string;
  /** Where the #id links. null when this viewer can't open the request any more (e.g. Ecomdy after Send back). */
  href: string | null;
}

// ---------- Store ----------

let events: StoredActivity[] = [];
let nextId = 1;
let version = 0;
const listeners = new Set<() => void>();
const notify = () => { version++; listeners.forEach((fn) => fn()); };
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Changes when an event is added. Use it as an effect dependency to re-read. */
export function useActivityVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

/** Returns a function that takes the event out again (Undo). */
export function addActivity(event: NewActivity): () => void {
  const stored: StoredActivity = { ...event, id: `ev-${nextId++}`, time: event.time ?? new Date().toISOString() };
  events = [stored, ...events];
  notify();
  return () => { events = events.filter((e) => e !== stored); notify(); };
}

/** Ecomdy staff do these to a partner's escalated request in front of the partner (chat + status). Everything else stays internal. */
const PARTNER_SEES_FROM_ECOMDY: ActivityType[] = ["replied", "solved", "sent_back", "unblocked", "kept_blocked"];

/** Who may see an event on this request, done by this side, right now (the request as it is after the action). */
export function audienceFor(type: ActivityType, actorSide: "partner" | "ecomdy" | "bot", c: Conversation): NewActivity["visibleTo"] {
  const partnerRequest = c.partnerId !== null;
  const ecomdyAppeal = isAppeal(c) && c.handledBy === "ecomdy";
  const withEcomdy = isEscalated(c) || type === "escalated" || type === "auto_escalated" || type === "sent_back";
  return {
    partner: partnerRequest && !(ecomdyAppeal && !isEscalated(c)) && (actorSide !== "ecomdy" || PARTNER_SEES_FROM_ECOMDY.includes(type)),
    ecomdy: !partnerRequest || ecomdyAppeal || withEcomdy,
  };
}

/** Builds an event for an action the signed-in person just took on this request. */
export function activityFrom(viewer: AdminViewer, type: ActivityType, c: Conversation, assigneeId?: ID): NewActivity {
  return {
    type,
    actor: { kind: "person", agentId: viewer.agentId },
    requestId: c.id,
    requestTitle: requestTitle(c),
    partnerId: c.partnerId,
    visibleTo: audienceFor(type, viewer.side, c),
    ...(assigneeId && assigneeId !== viewer.agentId ? { assigneeId } : {}),
  };
}

/** The system escalated a late request (lib/store's auto-escalation). */
export function autoEscalatedActivity(c: Conversation): NewActivity {
  return {
    type: "auto_escalated", actor: { kind: "system" }, requestId: c.id, requestTitle: requestTitle(c),
    partnerId: c.partnerId, visibleTo: audienceFor("auto_escalated", "bot", c), time: c.escalation?.at,
  };
}

// ---------- Seed events (real requests from the fake data) ----------

type Anchor = (c: Conversation) => string | undefined;
const created: Anchor = (c) => c.createdAt;
const escalatedAt: Anchor = (c) => c.escalation?.at;
const updated: Anchor = (c) => c.updatedAt;
/** The first message this person sent in the chat. */
const firstReplyBy = (agentId: ID): Anchor => (c) => c.messages.find((m) => m.from === "team" && m.agentId === agentId)?.sentAt;

interface Seed { type: ActivityType; by: "chatbot" | "system" | ID; id: ID; at: Anchor }

const SEEDS: Seed[] = [
  // Brightway Ads (Hoa's team)
  { type: "new_request", by: "chatbot", id: "c-10", at: created },
  { type: "new_request", by: "chatbot", id: "c-11", at: created },
  { type: "asked_info", by: "a-hoa", id: "c-6", at: firstReplyBy("a-hoa") },
  { type: "escalated", by: "a-hoa", id: "c-2", at: escalatedAt },
  { type: "escalated", by: "a-mai", id: "c-23", at: escalatedAt },
  { type: "escalated", by: "a-mai", id: "c-15", at: escalatedAt },
  { type: "auto_escalated", by: "system", id: "c-26", at: escalatedAt },
  { type: "sent_back", by: "a-minh", id: "c-8", at: escalatedAt },
  // Nova Growth
  { type: "new_request", by: "chatbot", id: "c-7", at: created },
  { type: "escalated", by: "a-vy", id: "c-24", at: escalatedAt },
  { type: "escalated", by: "a-tuan", id: "c-25", at: escalatedAt },
  { type: "escalated", by: "a-tuan", id: "c-27", at: escalatedAt },
  // Ecomdy's own customers
  { type: "new_request", by: "chatbot", id: "c-16", at: created },
  { type: "new_request", by: "chatbot", id: "c-17", at: created },
  { type: "replied", by: "a-linh", id: "c-3", at: firstReplyBy("a-linh") },
  { type: "asked_info", by: "a-linh", id: "c-20", at: updated },
  { type: "replied", by: "a-minh", id: "c-19", at: firstReplyBy("a-minh") },
  { type: "solved", by: "a-minh", id: "c-21", at: updated },
];

/**
 * Builds the seed events once, from every side's requests as the api has them when the app loads
 * (so a Brightway session still has Nova's escalations ready for Ecomdy later). Retried on the next read if it fails.
 */
let seeding: Promise<void> | null = null;
function ensureSeeded(): Promise<void> {
  seeding ??= (async () => {
    const [partners, agents] = await Promise.all([api.listPartners(), api.listAgents()]);
    const viewers: AdminViewer[] = [
      { side: "ecomdy", agentId: agents.find((a) => a.team === "ecomdy")?.id ?? "" },
      ...partners.flatMap((p): AdminViewer[] => {
        const a = agents.find((x) => x.partnerId === p.id);
        return a ? [{ side: "partner", partnerId: p.id, agentId: a.id }] : [];
      }),
    ];
    const lists = await Promise.all(viewers.map((v) => api.listConversations(v)));
    const byId = new Map(lists.flat().map((c) => [c.id, c]));
    const seeded = SEEDS.flatMap((s): StoredActivity[] => {
      const c = byId.get(s.id);
      const time = c && s.at(c);
      // Skip anything the data dates in the future (e.g. c-8's send-back is moved past now by the mock's time shift).
      if (!c || !time || time > new Date().toISOString()) return [];
      const actor: ActivityActor = s.by === "chatbot" || s.by === "system" ? { kind: s.by } : { kind: "person", agentId: s.by };
      const side = s.by === "chatbot" || s.by === "system" ? "bot" : agents.find((a) => a.id === s.by)?.team === "ecomdy" ? "ecomdy" : "partner";
      return [{
        id: `ev-seed-${s.type}-${s.id}`, type: s.type, actor, requestId: c.id, requestTitle: requestTitle(c), partnerId: c.partnerId,
        // An escalation step on a request that's since moved on is still visible to both sides that took part.
        visibleTo: s.type === "sent_back" || s.type === "escalated" || s.type === "auto_escalated"
          ? { partner: true, ecomdy: true }
          : audienceFor(s.type, side, c),
        time,
      }];
    });
    events = [...events, ...seeded].sort((a, b) => b.time.localeCompare(a.time));
    notify();
  })().catch((e) => { seeding = null; throw e; });
  return seeding;
}
// Start at once, so the seeds are read before anyone changes a request.
ensureSeeded().catch(() => {});

// ---------- Fake api ----------

let delayMs = 400;
let failing = false;

/** Test helpers, like api.dev: fail(true) → getActivity fails until fail(false); setDelay(ms) → slow it down. */
export const activityDev = {
  fail: (on = true) => { failing = on; },
  setDelay: (ms: number) => { delayMs = ms; },
};
if (import.meta.env?.DEV) (window as unknown as { activity: typeof activityDev }).activity = activityDev;

function actorFor(e: StoredActivity, viewer: AdminViewer, agents: Agent[]): Pick<ActivityEvent, "actor" | "actorKind" | "isMe"> {
  if (e.actor.kind === "chatbot") return { actor: "Chatbot", actorKind: "chatbot", isMe: false };
  if (e.actor.kind === "system") return { actor: "System", actorKind: "system", isMe: false };
  const id = e.actor.agentId;
  const a = agents.find((x) => x.id === id);
  // A partner never sees Ecomdy staff names (their owner is "Ecomdy" everywhere).
  if (viewer.side === "partner" && a?.team === "ecomdy") return { actor: ECOMDY_TEAM, actorKind: "team", isMe: false };
  return { actor: a?.firstName ?? "Someone", actorKind: "person", isMe: id === viewer.agentId };
}

const canSee = (viewer: AdminViewer, e: StoredActivity) =>
  viewer.side === "partner" ? e.visibleTo.partner && e.partnerId === viewer.partnerId : e.visibleTo.ecomdy;

// ---------- Loaded during the welcome after sign-in (with the Overview), so Recent activity opens filled ----------
let prefetchedActivity: { key: string; limit: number; items: ActivityEvent[] } | null = null;
const activityKey = (v: AdminViewer) => (v.side === "ecomdy" ? `ecomdy:${v.agentId}` : `partner:${v.partnerId}:${v.agentId}`);
export function prefetchActivity(viewer: AdminViewer, limit: number): Promise<void> {
  const key = activityKey(viewer);
  prefetchedActivity = null;
  return getActivity(viewer, { limit }).then((items) => { prefetchedActivity = { key, limit, items }; });
}
export const peekPrefetchedActivity = (viewer: AdminViewer, limit: number): ActivityEvent[] | null =>
  prefetchedActivity && prefetchedActivity.key === activityKey(viewer) && prefetchedActivity.limit === limit ? prefetchedActivity.items : null;
export const clearPrefetchedActivity = () => { prefetchedActivity = null; };

/** The latest `limit` events this viewer may see, newest first. Resolves after 400ms. */
export async function getActivity(viewer: AdminViewer, { limit = 8 }: { limit?: number } = {}): Promise<ActivityEvent[]> {
  const wait = new Promise((r) => setTimeout(r, delayMs));
  const [, conversations, agents, partners] = await Promise.all([
    ensureSeeded(), api.listConversations(viewer), api.listAgents(), api.listPartners(), wait,
  ]);
  if (failing) throw new Error("Couldn't load activity.");
  const open = new Map(conversations.filter((c) => isShown(c)).map((c) => [c.id, c]));
  return events
    .filter((e) => canSee(viewer, e))
    .slice(0, limit)
    .map((e) => {
      const c = open.get(e.requestId);
      return {
        id: e.id,
        type: e.type,
        ...actorFor(e, viewer, agents),
        requestId: e.requestId,
        requestTitle: c ? requestTitle(c) : e.requestTitle,
        partner: viewer.side === "ecomdy" ? partners.find((p) => p.id === e.partnerId)?.name ?? null : null,
        time: e.time,
        ...(e.assigneeId ? { assignee: agents.find((a) => a.id === e.assigneeId)?.firstName ?? "someone" } : {}),
        href: c ? requestPath(c) : null,
      };
    });
}
