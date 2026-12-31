/**
 * What eDev knows about the open request: plain text only, taken from what's already on the page.
 * The panel makes a fresh one for every question, so a new status, owner or reply is always in it.
 * It's plain data on purpose: the real eDev can get the same object as JSON.
 */
import type { AccountBlock, Agent, Appeal, Conversation, InternalNote, Partner } from "@shared/types";
import { me } from "../lib/me";
import { ownerOf } from "../lib/owners";
import { customerEmail, emailState, escalationNote, isAutoEscalated, isEscalated, replyDueText, requestStatus, requestTitle, statusLabel, type InboxRow } from "../lib/requests";
import { dayText } from "../lib/time";
import { urgencyLabel, urgencyOf } from "../lib/urgencyRules";

export interface EdevMessage {
  from: "customer" | "chatbot" | "staff";
  /** First name of the staff member. Empty for the customer and the chatbot. */
  name: string;
  /** Their partner company. Empty for Ecomdy staff. */
  company: string;
  text: string;
}

export interface EdevRequest {
  id: string;
  title: string;
  /** "Khoa", from khoa.lam@… The sample data has no name field. null = no name to go on. */
  name: string | null;
  email: string | null;
  emailTag: "verified" | "not found" | "none";
  accountId: string | null;
  product: string | null;
  /** The partner company this customer belongs to. null = Ecomdy's own customer. */
  partner: string | null;
  issueType: string | null;
  summary: string;
  status: string;
  solved: boolean;
  /** We asked the customer something and wait for the answer. */
  waiting: boolean;
  /** Our reply went out and we wait for the customer. */
  replied: boolean;
  owner: string;
  /** The signed-in person owns it. */
  mine: boolean;
  /** "Auto-assigned", or why the team leader gave it to someone. */
  ownerReason: string;
  urgency: string;
  urgencyReason: string;
  /** As on the page: "Late by 5h", "Due in 2h", "Paused", "Replied 3:54 PM" or "—". */
  due: string;
  late: boolean;
  /** Partner requests that came to Ecomdy. */
  escalation: { by: string; auto: boolean; note: string; day: string } | null;
  messages: EdevMessage[];
  notes: { by: string; company: string; text: string }[];
  /** Appeals only. */
  appeal: { blockReason: string; explanation: string; proof: string[]; decided: boolean } | null;
  /** The signed-in person's first name. */
  me: string;
  /** Ecomdy staff first names. Never in a message to a partner's customer. */
  staff: string[];
}

/** "khoa.lam@example.com" → "Khoa". Only for first.last@ addresses: "info@shop.com" is not a name. */
function nameFromEmail(email: string | null): string | null {
  const first = email?.match(/^([a-z]{2,12})\.[a-z]+@/)?.[1];
  if (!first || /^(info|sales|support|admin|hello|contact|team|billing|office|shop|new)$/.test(first)) return null;
  return first[0].toUpperCase() + first.slice(1);
}

export function edevRequest({ c, row, notes, agents, partners, appeal, block, urgencyReason }: {
  c: Conversation; row: InboxRow; notes: InternalNote[]; agents: Agent[]; partners: Partner[];
  appeal: Appeal | null; block: AccountBlock | null; urgencyReason: string;
}): EdevRequest {
  const person = (id: string | null | undefined) => agents.find((a) => a.id === id);
  const company = (id: string | null | undefined) => partners.find((p) => p.id === person(id)?.partnerId)?.name ?? "";
  const email = customerEmail(c);
  const tag = emailState(c);
  const owner = ownerOf(c);
  const status = requestStatus(c);
  return {
    id: c.id,
    title: requestTitle(c),
    name: nameFromEmail(email),
    email,
    emailTag: tag === "not_found" ? "not found" : tag,
    accountId: c.customer.accountId ?? null,
    product: row.productName === "—" ? null : row.productName,
    partner: partners.find((p) => p.id === c.partnerId)?.name ?? null,
    issueType: c.issueType,
    summary: c.summary ?? "",
    status: statusLabel[status],
    solved: status === "solved",
    waiting: status === "waiting",
    replied: c.status === "team_replied",
    owner: person(owner.agentId)?.firstName ?? "Someone on the team",
    mine: owner.agentId === me.agentId,
    ownerReason: owner.reassign ? `${person(owner.reassign.byAgentId)?.firstName ?? "The team leader"} reassigned it: “${owner.reassign.reason}”` : "It was assigned automatically.",
    urgency: urgencyLabel[urgencyOf(c).urgency],
    urgencyReason,
    due: replyDueText(row),
    late: row.overdue && !row.done,
    escalation: isEscalated(c) && c.escalation
      ? { by: isAutoEscalated(c) ? "" : person(c.escalation.agentId)?.firstName ?? "", auto: isAutoEscalated(c), note: escalationNote(c), day: dayText(c.escalation.at) }
      : null,
    messages: c.messages.map((m) => ({
      from: m.from === "bot" ? "chatbot" : m.from === "team" ? "staff" : "customer",
      name: m.from === "team" ? person(m.agentId)?.firstName ?? "Someone" : "",
      company: m.from === "team" ? company(m.agentId) : "",
      text: m.text,
    })),
    notes: notes.map((n) => ({ by: person(n.agentId)?.firstName ?? "Someone", company: company(n.agentId), text: n.text })),
    appeal: appeal ? {
      blockReason: block?.reason ?? "", explanation: appeal.explanation, proof: appeal.proof.map((p) => p.fileName),
      decided: appeal.status === "unblocked" || appeal.status === "kept_blocked",
    } : null,
    me: person(me.agentId)?.firstName ?? "",
    staff: agents.filter((a) => a.team === "ecomdy").map((a) => a.firstName),
  };
}
