/**
 * Notifications (the bell in the top bar). Fake, but worked out from the same data as the lists, so they agree:
 * - "New urgent request assigned to you · #c-12": an urgent request auto-assigned to you (when it arrived or was escalated).
 * - "Reply due in 15 min · #c-7": 15 minutes before the reply deadline of a request you own (not solved, not paused).
 * - "Reassigned to you by Hoa · #c-3": your team leader gave it to you.
 *
 * Privacy: only requests your side handles AND you own. A partner never gets Ecomdy's, and the other way round.
 * Read / unread is kept in memory per person (resets on refresh, like the fake api).
 */
import type { AdminViewer, Agent, Conversation, ID } from "@shared/types";
import { ownerOf } from "./owners";
import { ruleReplyDue, urgencyOf } from "./urgencyRules";

export type NoticeKind = "urgent" | "due" | "reassigned";

export interface Notice {
  /** Stable id: kind + request + when, so a new reassign is a new unread item. */
  key: string;
  kind: NoticeKind;
  text: string;
  requestId: ID;
  at: string;
}

/** At most this many in the list (newest first). */
const MAX = 8;
const DUE_SOON_MS = 15 * 60_000;

const read = new Map<ID, Set<string>>();
const readSet = (agentId: ID) => read.get(agentId) ?? read.set(agentId, new Set()).get(agentId)!;

export const isRead = (agentId: ID, key: string) => readSet(agentId).has(key);
export const markRead = (agentId: ID, keys: string[]) => { const s = readSet(agentId); keys.forEach((k) => s.add(k)); };

const isDone = (c: Conversation) => c.status === "solved" || c.status === "closed" || c.status === "bot_answering";

/** This person's notifications, newest first. `team`: their own side's people (for the leader's name). */
export function notificationsFor(viewer: AdminViewer, conversations: Conversation[], team: Agent[], now: Date = new Date()): Notice[] {
  const out: Notice[] = [];
  for (const c of conversations) {
    if (c.handledBy !== viewer.side || isDone(c)) continue;
    const owner = ownerOf(c);
    if (owner.agentId !== viewer.agentId) continue;
    const add = (kind: NoticeKind, text: string, at: string) => {
      if (at <= now.toISOString()) out.push({ key: `${kind}:${c.id}:${at}`, kind, text: `${text} · #${c.id}`, requestId: c.id, at });
    };

    if (owner.assignedBy === "auto" && urgencyOf(c).urgency === "urgent") {
      // Assigned when the chatbot handed it over, or when it reached this side (escalated / sent back).
      add("urgent", "New urgent request assigned to you", c.escalation?.at ?? c.createdAt);
    }
    if (owner.reassign && owner.reassign.byAgentId !== viewer.agentId) {
      const leader = team.find((a) => a.id === owner.reassign!.byAgentId)?.firstName ?? "your team leader";
      add("reassigned", `Reassigned to you by ${leader}`, owner.reassign.at);
    }
    const due = ruleReplyDue(c, now).dueAt;
    if (due) add("due", "Reply due in 15 min", new Date(new Date(due).getTime() - DUE_SOON_MS).toISOString());
  }
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX);
}
