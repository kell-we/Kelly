/**
 * Staff messages sent with "Ask for more info" (requests and appeals). In the data they look like any staff message,
 * so the admin remembers them: a question doesn't answer anything, and it pauses the clock until the customer replies.
 * Its own module (no imports from lib/store or lib/requests), so both can use it without a circular import.
 */
import type { Conversation, ID, Message } from "@shared/types";

const questionIds = new Set<ID>();

/** lib/store calls this right after "Ask for more info" sends the question. */
export const markQuestion = (messageId: ID) => { questionIds.add(messageId); };

/**
 * Was this staff message a question ("Ask for more info") rather than a real reply?
 * Either it was asked in this session, or (fake data) it's the latest staff message while the
 * request is still Waiting for customer: that's the question they haven't answered yet.
 */
export function isQuestion(c: Conversation, m: Message): boolean {
  if (m.from !== "team") return false;
  if (questionIds.has(m.id)) return true;
  const lastStaff = [...c.messages].reverse().find((x) => x.from === "team");
  return c.status === "waiting_for_customer" && lastStaff?.id === m.id;
}

/** The latest staff message that answers the customer (not a question). null if none. */
export function lastRealReplyMessage(c: Conversation): Message | null {
  return [...c.messages].reverse().find((m) => m.from === "team" && !isQuestion(c, m)) ?? null;
}

/**
 * Time spent waiting for the customer after each question sent at or after `since`: from the question to the
 * customer's next message (or `now`, if they haven't answered yet). Returned as [from, to] pairs.
 */
export function waitingSpans(c: Conversation, since: string, now: Date = new Date()): [Date, Date][] {
  const spans: [Date, Date][] = [];
  c.messages.forEach((m, i) => {
    if (m.from !== "team" || m.sentAt < since || !isQuestion(c, m)) return;
    const answer = c.messages.slice(i + 1).find((x) => x.from === "customer");
    spans.push([new Date(m.sentAt), answer ? new Date(answer.sentAt) : now]);
  });
  return spans;
}
