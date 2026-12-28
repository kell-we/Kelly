/**
 * Events shown as centred dividers in the Request detail chat: "Passed to the team", "Appeal sent",
 * "Assigned to Hoa", "Escalated to Ecomdy", "Sent back to partner", "Solved", and every urgency change
 * and every reassign with its reason
 * ("Linh changed urgency from Normal to Urgent, 28 Dec, 11:50 AM"). Admin only: the customer's chat never reads these.
 *
 * The api keeps no event history, so:
 * - Actions taken in this session are logged here by lib/store, at the moment they happen.
 * - The rest comes from the data: the chatbot's handover (lib/adminApi handoverAt), the appeal's sentAt, the latest escalation step,
 *   the owner from lib/owners (assigned: when the chatbot handed over, when it changed side, or the leader's
 *   reassign) and the status (solved).
 * In memory only, like the fake api: reloading the page resets both.
 */
import type { Appeal, Conversation, ID, InternalNote } from "@shared/types";
import { handoverAt } from "./adminApi";
import { ownerOf, type Owner } from "./owners";
import type { Urgency } from "./urgencyRules";

export type ChatEventKind = "passed" | "appeal_sent" | "assigned" | "escalated" | "sent_back" | "solved" | "urgency";

export interface ChatEvent {
  kind: ChatEventKind;
  at: string;
  /** "assigned": who owns it now. "urgency": who changed it. */
  agentId?: ID;
  /** Only for "assigned": picked by the auto-assign rule ("Auto-assigned to Hoa"). */
  auto?: boolean;
  /** Only for "assigned" by the team leader: who did it, from whom, and why. */
  reassign?: { byAgentId: ID; reason: string; fromAgentId?: ID; /** The owner before it, so an earlier reassign keeps its line. */ before?: Owner };
  /** Only for "urgency". */
  from?: Urgency;
  to?: Urgency;
}

const logged = new Map<ID, ChatEvent[]>();

/** lib/store calls this when an action happens. Returns a function that takes the event out again (Undo). */
export function logEvent(conversationId: ID, event: ChatEvent): () => void {
  logged.set(conversationId, [...(logged.get(conversationId) ?? []), event]);
  return () => { logged.set(conversationId, (logged.get(conversationId) ?? []).filter((e) => e !== event)); };
}

/** Every event for this request, oldest first. `solved` = the request's status is Solved right now. */
export function chatEvents(c: Conversation, _notes: InternalNote[], appeal: Appeal | null, solved: boolean): ChatEvent[] {
  const log = logged.get(c.id) ?? [];
  const has = (kind: ChatEventKind) => log.some((e) => e.kind === kind);
  const events: ChatEvent[] = [...log];

  // How it reached the team: an appeal, or the chatbot handing over: right after the last message before the
  // first staff reply (the customer's "I still need help", or the chatbot's last answer). The chatbot no longer
  // posts its own "passed to the team" bubble, so this divider is what shows the handover.
  if (appeal) {
    events.push({ kind: "appeal_sent", at: appeal.sentAt });
  } else {
    events.push({ kind: "passed", at: handoverAt(c) });
  }

  // The owner (lib/owners), if this session didn't log an assignment. Auto-assigned when the chatbot handed it over
  // (or when it last changed side: escalated / sent back); a team leader's reassign shows at its own time.
  if (!has("assigned")) {
    const o = ownerOf(c);
    const handover = events.find((e) => e.kind === "passed" || e.kind === "appeal_sent")?.at ?? c.createdAt;
    // One second after the step it follows, so "Passed to the team" / "Escalated" show first.
    const at = o.reassign?.at ?? new Date(Date.parse(c.escalation ? c.escalation.at : handover) + 1000).toISOString();
    events.push({ kind: "assigned", at, agentId: o.agentId, auto: o.assignedBy === "auto", reassign: o.reassign });
  }

  // This session reassigned it: the reassign from before that stays in the history.
  const before = log.find((e) => e.kind === "assigned")?.reassign?.before;
  if (before?.reassign) events.push({ kind: "assigned", at: before.reassign.at, agentId: before.agentId, reassign: before.reassign });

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
