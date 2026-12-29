/**
 * Notifications (the bell in the top bar). Fake, but every one points at a real request and takes its time from
 * that request's own data (messages, reassign), so the bell agrees with the lists and Request detail.
 *
 * Types (icon colour in components/NotificationBell):
 * - urgent      "New urgent request"            a new Urgent request auto-assigned to you (urgency comes from the rules)
 * - assigned    "Assigned to you"               a new Normal / Low request auto-assigned to you
 * - reassigned  "Linh reassigned #c-19 to you"  your team leader gave it to you (matches requestInfo's `reassign`)
 * - replied     "Customer replied"              the customer wrote back in the chat
 * - appeal      "Appeal received"               a customer appealed a block
 * - reminder    "Reminder: still waiting"       a "Remind me" you set, once its time has come (lib/reminders)
 * No "late" or "almost late" notifications: urgency comes from rules, not from time.
 *
 * Each notification goes to one person, about a request they own.
 * Read / unread is kept in memory per person (resets on refresh, like the fake api). Some start as read.
 */
import type { Agent, Conversation, ID } from "@shared/types";
import type { Viewer } from "./me";
import { ownerOf } from "./owners";
import { dueReminders } from "./reminders";
import { requestStatus, requestTitle } from "./requests";

export type NoticeKind = "urgent" | "assigned" | "reassigned" | "replied" | "appeal" | "reminder";

export interface Notice {
  /** Stable id: kind + request. */
  key: string;
  kind: NoticeKind;
  /** Bold line, e.g. "Customer replied" or "Linh reassigned #c-19 to you". */
  title: string;
  requestId: ID;
  /** The request's title (second line, with its #id). */
  requestTitle: string;
  at: string;
}

/** One fake notification: who gets it, about which request, and whether it starts as read. */
interface Seed { to: ID; kind: NoticeKind; requestId: ID; read?: boolean }

/*
 * Everyone in the sample team has some, all on requests the person owns now (lib/owners):
 * a customer's appeal, new requests, a customer who wrote back, and the two the Team leader reassigned (c-10, c-19).
 */
const SEEDS: Seed[] = [
  { to: "a-hoa", kind: "appeal", requestId: "c-13" },
  { to: "a-hoa", kind: "urgent", requestId: "c-6" },
  { to: "a-hoa", kind: "assigned", requestId: "c-12", read: true },
  { to: "a-hoa", kind: "urgent", requestId: "c-8", read: true },
  { to: "a-hoa", kind: "replied", requestId: "c-32", read: true },
  { to: "a-hoa", kind: "replied", requestId: "c-34", read: true },
  { to: "a-mai", kind: "reassigned", requestId: "c-10" },
  { to: "a-mai", kind: "assigned", requestId: "c-11" },
  { to: "a-mai", kind: "replied", requestId: "c-33", read: true },
  { to: "a-tuan", kind: "appeal", requestId: "c-9" },
  { to: "a-tuan", kind: "replied", requestId: "c-44", read: true },
  { to: "a-vy", kind: "assigned", requestId: "c-7" },
  { to: "a-vy", kind: "replied", requestId: "c-45", read: true },
  { to: "a-linh", kind: "urgent", requestId: "c-29" },
  { to: "a-linh", kind: "assigned", requestId: "c-18", read: true },
  { to: "a-linh", kind: "assigned", requestId: "c-31", read: true },
  { to: "a-minh", kind: "reassigned", requestId: "c-19" },
  { to: "a-minh", kind: "urgent", requestId: "c-30", read: true },
];

const keyOf = (s: Seed) => `${s.kind}:${s.requestId}`;

const read = new Map<ID, Set<string>>();
const readSet = (agentId: ID) => {
  let set = read.get(agentId);
  if (!set) {
    set = new Set(SEEDS.filter((s) => s.to === agentId && s.read).map(keyOf));
    read.set(agentId, set);
  }
  return set;
};

export const isRead = (agentId: ID, key: string) => readSet(agentId).has(key);
export const markRead = (agentId: ID, keys: string[]) => { const s = readSet(agentId); keys.forEach((k) => s.add(k)); };

const lastCustomerAt = (c: Conversation) => [...c.messages].reverse().find((m) => m.from === "customer")?.sentAt ?? c.updatedAt;

/** When it happened, from the request's own data. null = the data doesn't support it (then it's left out). */
function whenOf(kind: NoticeKind, c: Conversation): string | null {
  switch (kind) {
    case "urgent":
    case "assigned": return c.createdAt;
    case "replied":
    case "appeal": return lastCustomerAt(c);
    case "reassigned": return ownerOf(c).reassign?.at ?? null;
    case "reminder": return null; // not a seed: see notificationsFor
  }
}

/** The bold line. Reassigned names the team leader: "Linh reassigned #c-19 to you". */
function titleOf(kind: NoticeKind, c: Conversation, team: Agent[]): string {
  switch (kind) {
    case "urgent": return "New urgent request";
    case "assigned": return "Assigned to you";
    case "replied": return "Customer replied";
    case "appeal": return "Appeal received";
    case "reminder": return "Reminder: still waiting for the customer";
    case "reassigned": {
      const leader = team.find((a) => a.id === ownerOf(c).reassign?.byAgentId)?.firstName ?? "Your team leader";
      return `${leader} reassigned #${c.id} to you`;
    }
  }
}

/** This person's notifications, newest first. `team`: for the leader's name. */
export function notificationsFor(viewer: Viewer, conversations: Conversation[], team: Agent[], now: Date = new Date()): Notice[] {
  const out: Notice[] = [];
  for (const seed of SEEDS) {
    if (seed.to !== viewer.agentId) continue;
    const c = conversations.find((x) => x.id === seed.requestId);
    // Only requests this person owns now (so it agrees with the lists).
    if (!c || ownerOf(c).agentId !== viewer.agentId) continue;
    const at = whenOf(seed.kind, c);
    if (!at || at > now.toISOString()) continue;
    out.push({ key: keyOf(seed), kind: seed.kind, title: titleOf(seed.kind, c, team), requestId: c.id, requestTitle: requestTitle(c), at });
  }
  // "Remind me": only while it's still waiting for the customer.
  for (const [id, at] of dueReminders(viewer.agentId, now)) {
    const c = conversations.find((x) => x.id === id);
    if (!c || requestStatus(c) !== "waiting") continue;
    out.push({ key: `reminder:${id}:${at.toISOString()}`, kind: "reminder", title: titleOf("reminder", c, team), requestId: id, requestTitle: requestTitle(c), at: at.toISOString() });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
