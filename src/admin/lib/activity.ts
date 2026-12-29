/**
 * "Recent activity" on the Overview: a fake activity api, in the same style as the shared fake api.
 *
 * - getActivity(viewer, { limit }) resolves after 400ms. To test the error state, in the browser console (dev):
 *   activity.fail(true) → every call fails until activity.fail(false). (Sticky on purpose: React's dev double-run
 *   would swallow a one-shot "fail next".) activity.setDelay(3000) → a long loading state.
 * - addActivity(event) puts a new event on top. lib/store calls it after every admin action
 *   (Reassign, Send reply, Internal note, Ask for more info, Solve, Unblock, Keep block);
 *   Request detail calls it after "Add to chatbot answers".
 * - Seed events: ~17 real ones from the fake data (real request ids, people, times), built once from the api
 *   when the app loads, so every time matches the request it points to.
 * In memory only, like the fake api: reloading the page resets it.
 */
import { useSyncExternalStore } from "react";
import { api } from "./adminApi";
import type { Conversation, ID } from "@shared/types";
import { me, type Viewer } from "./me";
import { isShown, requestPath, requestTitle } from "./requests";

export type ActivityType =
  | "new_request"      // the chatbot passed it to the team
  | "assigned"
  | "replied"
  | "note"             // internal note
  | "asked_info"       // Ask for more info
  | "solved"
  | "added_to_chatbot" // Add to chatbot answers
  | "unblocked"
  | "kept_blocked";

/** Who did it. */
export type ActivityActor = { kind: "person"; agentId: ID } | { kind: "chatbot" };

/** What addActivity takes. `time` defaults to now. */
export interface NewActivity {
  type: ActivityType;
  actor: ActivityActor;
  requestId: ID;
  requestTitle: string;
  /** The partner the request belongs to; null = an Ecomdy customer. */
  partnerId: ID | null;
  /** "assigned" to someone else than the actor. */
  assigneeId?: ID;
  time?: string;
}

interface StoredActivity extends NewActivity { id: ID; time: string }

/** One row as a viewer sees it. */
export interface ActivityEvent {
  id: ID;
  type: ActivityType;
  /** "Hoa" or "Chatbot". */
  actor: string;
  actorKind: "person" | "chatbot";
  /** The signed-in person did it. */
  isMe: boolean;
  requestId: ID;
  requestTitle: string;
  /** The partner the customer belongs to. null = Ecomdy's own customer. */
  partner: string | null;
  time: string;
  /** "assigned" to someone else: their name. */
  assignee?: string;
  /** Where the #id links. null when the request can't be opened any more. */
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

/** Builds an event for an action the signed-in person just took on this request. */
export function activityFrom(viewer: Viewer, type: ActivityType, c: Conversation, assigneeId?: ID): NewActivity {
  return {
    type,
    actor: { kind: "person", agentId: viewer.agentId },
    requestId: c.id,
    requestTitle: requestTitle(c),
    partnerId: c.partnerId,
    ...(assigneeId && assigneeId !== viewer.agentId ? { assigneeId } : {}),
  };
}

// ---------- Seed events (real requests from the fake data) ----------

type Anchor = (c: Conversation) => string | undefined;
const created: Anchor = (c) => c.createdAt;
const updated: Anchor = (c) => c.updatedAt;
/** The first message this person sent in the chat. */
const firstReplyBy = (agentId: ID): Anchor => (c) => c.messages.find((m) => m.from === "team" && m.agentId === agentId)?.sentAt;

interface Seed { type: ActivityType; by: "chatbot" | ID; id: ID; at: Anchor }

const SEEDS: Seed[] = [
  // Partners' customers
  { type: "new_request", by: "chatbot", id: "c-10", at: created },
  { type: "new_request", by: "chatbot", id: "c-11", at: created },
  { type: "asked_info", by: "a-hoa", id: "c-6", at: firstReplyBy("a-hoa") },
  { type: "new_request", by: "chatbot", id: "c-7", at: created },
  // Ecomdy's own customers
  { type: "new_request", by: "chatbot", id: "c-16", at: created },
  { type: "new_request", by: "chatbot", id: "c-17", at: created },
  { type: "replied", by: "a-linh", id: "c-3", at: firstReplyBy("a-linh") },
  { type: "asked_info", by: "a-linh", id: "c-20", at: updated },
  { type: "replied", by: "a-minh", id: "c-19", at: firstReplyBy("a-minh") },
  { type: "solved", by: "a-minh", id: "c-21", at: updated },
];

/**
 * Builds the seed events once, from the requests as the api has them when the app loads. Retried on the next read if it fails.
 */
let seeding: Promise<void> | null = null;
function ensureSeeded(): Promise<void> {
  seeding ??= (async () => {
    const byId = new Map((await api.listConversations(me)).map((c) => [c.id, c]));
    const seeded = SEEDS.flatMap((s): StoredActivity[] => {
      const c = byId.get(s.id);
      const time = c && s.at(c);
      // Skip anything the data dates in the future.
      if (!c || !time || time > new Date().toISOString()) return [];
      const actor: ActivityActor = s.by === "chatbot" ? { kind: "chatbot" } : { kind: "person", agentId: s.by };
      return [{ id: `ev-seed-${s.type}-${s.id}`, type: s.type, actor, requestId: c.id, requestTitle: requestTitle(c), partnerId: c.partnerId, time }];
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

// ---------- Loaded during the welcome after sign-in (with the Overview), so Recent activity opens filled ----------
let prefetchedActivity: { key: string; limit: number; items: ActivityEvent[] } | null = null;
export function prefetchActivity(viewer: Viewer, limit: number): Promise<void> {
  const key = viewer.agentId;
  prefetchedActivity = null;
  return getActivity(viewer, { limit }).then((items) => { prefetchedActivity = { key, limit, items }; });
}
export const peekPrefetchedActivity = (viewer: Viewer, limit: number): ActivityEvent[] | null =>
  prefetchedActivity && prefetchedActivity.key === viewer.agentId && prefetchedActivity.limit === limit ? prefetchedActivity.items : null;
export const clearPrefetchedActivity = () => { prefetchedActivity = null; };

/** The latest `limit` events, newest first. Resolves after 400ms. */
export async function getActivity(viewer: Viewer, { limit = 8 }: { limit?: number } = {}): Promise<ActivityEvent[]> {
  const wait = new Promise((r) => setTimeout(r, delayMs));
  const [, conversations, agents, partners] = await Promise.all([
    ensureSeeded(), api.listConversations(viewer), api.listAgents(), api.listPartners(), wait,
  ]);
  if (failing) throw new Error("Couldn't load activity.");
  const open = new Map(conversations.filter(isShown).map((c) => [c.id, c]));
  const nameOf = (id: ID) => agents.find((a) => a.id === id)?.firstName;
  return events
    .slice(0, limit)
    .map((e) => {
      const c = open.get(e.requestId);
      return {
        id: e.id,
        type: e.type,
        actor: e.actor.kind === "chatbot" ? "Chatbot" : nameOf(e.actor.agentId) ?? "Someone",
        actorKind: e.actor.kind,
        isMe: e.actor.kind === "person" && e.actor.agentId === viewer.agentId,
        requestId: e.requestId,
        requestTitle: c ? requestTitle(c) : e.requestTitle,
        partner: partners.find((p) => p.id === e.partnerId)?.name ?? null,
        time: e.time,
        ...(e.assigneeId ? { assignee: nameOf(e.assigneeId) ?? "someone" } : {}),
        href: c ? requestPath(c) : null,
      };
    });
}
