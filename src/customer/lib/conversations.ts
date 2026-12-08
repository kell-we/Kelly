import type { Agent, Conversation, ConversationStatus, IssueType, Message } from "@shared/types";

/**
 * How the signed-in customer view sorts their conversations (system skill, section 5):
 * - needsReply: the team is waiting on the customer (asked for info, or replied).
 * - cases:      a person from the team is working on it (assigned, or has replied). "Cases with the team".
 * - requests:   the bot couldn't solve it and it's with the team, but no person has picked it up yet.
 * - past:       finished chats (solved / closed) and chats the assistant is still handling.
 * A conversation that needs a reply also shows under cases, so the list stays complete.
 */
export function groupConversations(list: Conversation[]) {
  const open = (c: Conversation) => c.status !== "solved" && c.status !== "closed" && c.status !== "bot_answering";
  const hasPerson = (c: Conversation) => c.assigneeId !== null || c.messages.some((m) => m.from === "team");
  return {
    needsReply: list.filter((c) => c.status === "waiting_for_customer" || c.status === "team_replied"),
    cases: list.filter((c) => open(c) && hasPerson(c)),
    requests: list.filter((c) => open(c) && !hasPerson(c)),
    past: list.filter((c) => !open(c)),
  };
}

/** What it's about: the customer's first message. */
export const titleOf = (c: Conversation) => c.messages.find((m) => m.from === "customer")?.text ?? "Conversation";

export const lastMessage = (c: Conversation): Message | undefined => c.messages[c.messages.length - 1];
export const lastTeamMessage = (c: Conversation): Message | undefined =>
  [...c.messages].reverse().find((m) => m.from === "team");

/** The person on it: the assignee, or whoever replied last. */
export function personOn(c: Conversation, agents: Agent[]): Agent | undefined {
  const id = c.assigneeId ?? lastTeamMessage(c)?.agentId;
  return agents.find((a) => a.id === id);
}

/**
 * Name shown to customers for a team member. TO CONFIRM (CLAUDE.md open decision): proposed first name +
 * team. On the Ecomdy website we say "Support team" rather than the partner's brand.
 */
export const teamName = (a: Agent | undefined) => (a ? `${a.firstName} · Support team` : "Support team");

export const issueLabel: Record<IssueType, string> = {
  payment: "Top-up & payments",
  ad_account: "Ad accounts",
  account_blocked: "Account appeal",
  general: "General",
  pre_sales: "New to Ecomdy",
};

/** Status tag colour: real statuses only. Amber = waiting on someone, green = solved, indigo = the team replied. */
export const statusTone: Record<ConversationStatus, "neutral" | "amber" | "green" | "brand"> = {
  bot_answering: "neutral",
  waiting_for_team: "amber",
  team_replied: "brand",
  waiting_for_customer: "amber",
  solved: "green",
  closed: "neutral",
};

/** "6 Dec, 10:00" in the visitor's time zone. */
export function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
