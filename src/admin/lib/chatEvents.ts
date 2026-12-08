/**
 * Events shown as centred dividers in the Request detail chat: "Passed to the team", "Appeal sent",
 * "Assigned to Hoa", "Escalated to Ecomdy", "Sent back to partner", "Solved".
 *
 * The api keeps no event history, so:
 * - Actions taken in this session are logged here by lib/store, at the moment they happen.
 * - The rest comes from the data: the bot's handover, the appeal's sentAt, the latest escalation step,
 *   the owner's first reply or note (assigned) and the status (solved).
 * In memory only, like the fake api: reloading the page resets both.
 */
import type { Appeal, Conversation, ID, InternalNote } from "@shared/types";

export type ChatEventKind = "passed" | "appeal_sent" | "assigned" | "escalated" | "sent_back" | "solved";

export interface ChatEvent {
  kind: ChatEventKind;
  at: string;
  /** Only for "assigned": who owns it now. */
  agentId?: ID;
}

const logged = new Map<ID, ChatEvent[]>();

/** lib/store calls this when an action happens. */
export function logEvent(conversationId: ID, event: ChatEvent) {
  logged.set(conversationId, [...(logged.get(conversationId) ?? []), event]);
}

/** Every event for this request, oldest first. `solved` = the request's status is Solved right now. */
export function chatEvents(c: Conversation, notes: InternalNote[], appeal: Appeal | null, solved: boolean): ChatEvent[] {
  const log = logged.get(c.id) ?? [];
  const has = (kind: ChatEventKind) => log.some((e) => e.kind === kind);
  const events: ChatEvent[] = [...log];

  // How it reached the team: an appeal, or the chatbot handing over (its last message before the first staff reply).
  if (appeal) {
    events.push({ kind: "appeal_sent", at: appeal.sentAt });
  } else {
    const firstStaff = c.messages.findIndex((m) => m.from === "team");
    const before = firstStaff === -1 ? c.messages : c.messages.slice(0, firstStaff);
    const handover = [...before].reverse().find((m) => m.from === "bot");
    events.push({ kind: "passed", at: handover?.sentAt ?? c.createdAt });
  }

  // The owner, if this session didn't assign it: just before the first reply or note they wrote.
  if (c.assigneeId && !has("assigned")) {
    const times = [
      ...c.messages.filter((m) => m.from === "team" && m.agentId === c.assigneeId).map((m) => m.sentAt),
      ...notes.filter((n) => n.agentId === c.assigneeId).map((n) => n.createdAt),
    ].sort();
    if (times[0]) events.push({ kind: "assigned", at: times[0], agentId: c.assigneeId });
  }

  // The latest escalation step (the api keeps only that one). Skipped if this session already logged it.
  if (c.escalation) {
    const kind: ChatEventKind = c.escalation.state === "escalated" ? "escalated" : "sent_back";
    if (!log.some((e) => e.kind === kind && e.at === c.escalation!.at)) events.push({ kind, at: c.escalation.at });
  }

  if (solved && !has("solved")) {
    events.push({ kind: "solved", at: appeal?.status === "unblocked" && appeal.decidedAt ? appeal.decidedAt : c.updatedAt });
  }

  return events.sort((a, b) => a.at.localeCompare(b.at));
}
