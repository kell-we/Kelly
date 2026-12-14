/**
 * Urgency rules (internal): the chatbot uses them to set each request's urgency and reply time.
 * Customers never see them. Shown in Chatbot knowledge → Urgency rules, with the same category tabs as Answers.
 *
 * - Each side has its own rules: Ecomdy's for Ecomdy's own customers, each partner's for its customers.
 *   A request uses the rules of the side it belongs to (its partner, or Ecomdy), also once escalated.
 * - A request is linked to the rule it matched (lib/requestInfo ruleId). Its urgency and reply deadline come
 *   from that rule, so editing a rule changes every request linked to it.
 * - "Change urgency" on Request detail overrides one request (new urgency + a required reason); the reply time
 *   then follows the new urgency (Urgent 1h, Normal 4h, Low 24h).
 * - Reply times are working hours, like the rest of the admin (9:00–17:00, Mon–Fri, UTC+7).
 * - Fake and in memory, like the fake api: a page refresh resets everything.
 */
import { replyDue } from "@shared/api";
import type { AdminViewer, Conversation, ID, ReplyDue } from "@shared/types";
import type { Category } from "./library";
import { getRequestInfo } from "./requestInfo";
import { changed } from "./store";

export type Urgency = "urgent" | "normal" | "low";
export const urgencyOrder: Urgency[] = ["urgent", "normal", "low"];
export const urgencyLabel: Record<Urgency, string> = { urgent: "Urgent", normal: "Normal", low: "Low" };
/** Sort rank: Urgent first. */
export const urgencyRank: Record<Urgency, number> = { urgent: 0, normal: 1, low: 2 };

/** Reply times, in working hours. */
export type ReplyHours = 1 | 4 | 24;
/** Reply time that goes with each urgency. A rule's reply time always follows its urgency (the board's columns). */
export const URGENCY_HOURS: Record<Urgency, ReplyHours> = { urgent: 1, normal: 4, low: 24 };

export interface UrgencyRule {
  id: ID;
  category: Category;
  /** Plain text, e.g. "Payment charged twice or failed". */
  text: string;
  urgency: Urgency;
  /** Always URGENCY_HOURS[urgency]: set by add / update / move, never typed in. */
  replyHours: ReplyHours;
  /** 2–3 things a customer might write that trigger it (shown small on the card; Test a message matches them too). */
  examples?: string[];
}

/** What the rule form sends. The reply time comes from the urgency. Examples are kept when a rule is edited. */
export type RuleInput = Omit<UrgencyRule, "id" | "replyHours" | "examples">;

/** Whose rules: "ecomdy" or a partner id. */
export type RuleScope = "ecomdy" | ID;
export const scopeOfViewer = (v: AdminViewer): RuleScope => (v.side === "ecomdy" ? "ecomdy" : v.partnerId);
export const scopeOfRequest = (c: Conversation): RuleScope => c.partnerId ?? "ecomdy";

/** The id every side's fallback rule has. A request whose rule was deleted uses it. */
export const FALLBACK_RULE_ID = "ur-other";

/**
 * Starting rules. The first 5 are Bel's placeholders. The last 3 cover sample requests none of those match
 * (appeals and suspensions, invoices and refunds, anything else).
 */
const seed: UrgencyRule[] = [
  { id: "ur-pay-failed", category: "payment", text: "Payment charged twice or failed", urgency: "urgent", replyHours: 1,
    examples: ["I was charged twice for one top-up", "My card payment failed", "Every card top-up gets declined"] },
  { id: "ur-ads-stopped", category: "ads", text: "Ads stopped after a payment", urgency: "urgent", replyHours: 1,
    examples: ["My ads stopped running after I paid", "Campaigns paused even though the payment went through"] },
  { id: "ur-balance", category: "balance", text: "Balance not updated after a top-up", urgency: "urgent", replyHours: 1,
    examples: ["My top-up isn't in my balance", "Bank transfer top-up still missing", "Top-up stuck as pending"] },
  { id: "ur-teammate", category: "accounts", text: "Can't add a teammate", urgency: "normal", replyHours: 4,
    examples: ["How do I add my teammate to the ad account?", "Teammate invite never arrived"] },
  { id: "ur-howto", category: "other", text: "How-to question", urgency: "low", replyHours: 24,
    examples: ["How do I change my ad account time zone?", "Which service should I start with?", "How do I export a report?"] },
  { id: "ur-blocked", category: "accounts", text: "Account blocked or suspended", urgency: "urgent", replyHours: 1,
    examples: ["My account was blocked", "Ad account suspended with no reason", "I'd like to appeal a block"] },
  { id: "ur-billing", category: "payment", text: "Invoice, refund or billing details", urgency: "normal", replyHours: 4,
    examples: ["I need an invoice with my tax number", "Refund my unused balance", "Can't download last month's invoice"] },
  { id: FALLBACK_RULE_ID, category: "other", text: "Anything else", urgency: "normal", replyHours: 4,
    examples: ["Dashboard keeps logging me out", "Pixel not tracking purchases", "The dashboard won't load on my phone"] },
];

/** Each side starts with its own copy. Changing one side's rules never touches another side's. */
const rulesByScope = new Map<RuleScope, UrgencyRule[]>();
function rulesOf(scope: RuleScope): UrgencyRule[] {
  let list = rulesByScope.get(scope);
  if (!list) { list = seed.map((r) => ({ ...r, examples: r.examples && [...r.examples] })); rulesByScope.set(scope, list); }
  return list;
}

/** This side's rules: Urgent first, then by category, then A–Z. */
export function listRules(scope: RuleScope): UrgencyRule[] {
  return [...rulesOf(scope)].sort((a, b) =>
    urgencyRank[a.urgency] - urgencyRank[b.urgency] || a.category.localeCompare(b.category) || a.text.localeCompare(b.text));
}

/** How many requests on this side are linked to the rule (for the delete confirm). */
export function linkedCount(rule: UrgencyRule, conversations: Conversation[], scope: RuleScope): number {
  return conversations.filter((c) => scopeOfRequest(c) === scope && getRequestInfo(c.id)?.ruleId === rule.id).length;
}

/**
 * How many of this side's requests matched the rule "this week": created in the last 7 days (a rolling week, so
 * the count doesn't drop to 0 every Monday morning). Only requests the chatbot handed over (not still with the bot)
 * and linked to the rule (lib/requestInfo ruleId) count. Note: the Overview chart's week starts on Monday instead.
 */
export function matchedThisWeek(rule: UrgencyRule, conversations: Conversation[], scope: RuleScope, now: Date = new Date()): number {
  const from = now.getTime() - 7 * 86400_000;
  return conversations.filter((c) => {
    const at = new Date(c.createdAt).getTime();
    return c.status !== "bot_answering" && scopeOfRequest(c) === scope && getRequestInfo(c.id)?.ruleId === rule.id
      && at >= from && at <= now.getTime();
  }).length;
}

// ---------- Test a message (prototype) ----------

/** Words that say nothing about the problem. */
const STOP = new Set("a an and are at be but by can cant can't do does for from has have i in is it its me my no not of on or our so t that the this to up was we with you your after before".split(" "));
/** Lowercase words, without stop words. "top-up" → ["top"]. */
const words = (text: string) => text.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 1 && !STOP.has(w));
/** Same word, roughly: "charged" ~ "charge", "payments" ~ "payment" (first 5 letters, or the whole short word). */
const sameWord = (a: string, b: string) => (a.length < 5 || b.length < 5 ? a === b : a.slice(0, 5) === b.slice(0, 5));

/**
 * Preview only: which rule a customer message would match, by shared keywords with the rule text or one of its
 * example phrases (the best of them counts). Most shared words wins; a tie goes to the more urgent rule.
 * No shared word → "Anything else" (its examples are only shown, never matched: it's what's left over).
 * (The real chatbot reads the whole chat.)
 */
export function previewMatch(scope: RuleScope, message: string): UrgencyRule {
  const said = words(message);
  let best: { rule: UrgencyRule; score: number } | null = null;
  for (const rule of listRules(scope)) { // Urgent first, so the first of a tie is the most urgent
    if (rule.id === FALLBACK_RULE_ID) continue;
    const shared = (text: string) => words(text).filter((w) => said.some((m) => sameWord(w, m))).length;
    const score = Math.max(shared(rule.text), ...(rule.examples ?? []).map(shared));
    if (score > 0 && (!best || score > best.score)) best = { rule, score };
  }
  const list = rulesOf(scope);
  return best?.rule ?? list.find((r) => r.id === FALLBACK_RULE_ID) ?? NO_RULE;
}

let nextId = 1;
export const urgencyRules = {
  add(scope: RuleScope, input: RuleInput): UrgencyRule {
    const rule = { ...input, replyHours: URGENCY_HOURS[input.urgency], id: `ur-new-${nextId++}` };
    rulesOf(scope).push(rule);
    changed(); // lists and deadlines re-read
    return rule;
  },
  update(scope: RuleScope, id: ID, input: RuleInput): void {
    const rule = rulesOf(scope).find((r) => r.id === id);
    if (!rule) throw new Error("This rule doesn't exist any more.");
    Object.assign(rule, input, { replyHours: URGENCY_HOURS[input.urgency] });
    changed();
  },
  /** Board: drag to a column, or "Move to". The reply time follows the new urgency. */
  move(scope: RuleScope, id: ID, urgency: Urgency): void {
    const rule = rulesOf(scope).find((r) => r.id === id);
    if (!rule) throw new Error("This rule doesn't exist any more.");
    rule.urgency = urgency;
    rule.replyHours = URGENCY_HOURS[urgency];
    changed();
  },
  /** Requests linked to it fall back to "Anything else" (or Normal 4h if that's gone too). */
  remove(scope: RuleScope, id: ID): void {
    const list = rulesOf(scope);
    const i = list.findIndex((r) => r.id === id);
    if (i >= 0) list.splice(i, 1);
    changed();
  },
};

// ---------- One request's urgency ----------

/** Used when a request's rule and the side's "Anything else" rule are both deleted. */
const NO_RULE: UrgencyRule = { id: "none", category: "other", text: "No rule matched", urgency: "normal", replyHours: 4 };

export interface UrgencyChange { from: Urgency; to: Urgency; reason: string; byAgentId: ID; at: string }
const changes = new Map<ID, UrgencyChange>();

export interface RequestUrgency {
  urgency: Urgency;
  replyHours: ReplyHours;
  /** The rule it matched (its own side's). */
  rule: UrgencyRule;
  /** Set when someone changed the urgency by hand. */
  change: UrgencyChange | null;
}

/** The rule a request matched: its ruleId on its own side, else that side's "Anything else". */
export function ruleFor(c: Conversation): UrgencyRule {
  const list = rulesOf(scopeOfRequest(c));
  const id = getRequestInfo(c.id)?.ruleId;
  return list.find((r) => r.id === id) ?? list.find((r) => r.id === FALLBACK_RULE_ID) ?? NO_RULE;
}

export function urgencyOf(c: Conversation): RequestUrgency {
  const rule = ruleFor(c);
  const change = changes.get(c.id) ?? null;
  if (change) return { urgency: change.to, replyHours: URGENCY_HOURS[change.to], rule, change };
  return { urgency: rule.urgency, replyHours: rule.replyHours, rule, change: null };
}

/**
 * When a reply is due, from the request's urgency. Same clock as before (Kelly's replyDue: starts at the
 * customer's latest message or the escalation, paused while waiting for the customer, working hours);
 * only the number of hours comes from the rule now.
 *
 * In progress after the team replied ("team_replied": the team said it would follow up, e.g. c-3): Kelly's clock
 * stops there, but In progress always needs a reply due (Bel's rule). So the clock runs again from the latest
 * message in the chat, with the same urgency hours. Waiting for customer stays paused; Solved has none.
 */
export function ruleReplyDue(c: Conversation, now: Date = new Date()): ReplyDue {
  const hours = urgencyOf(c).replyHours;
  const target = [{ scope: { side: "ecomdy" as const }, issueType: c.issueType ?? "general", businessHours: hours }];
  if (c.status === "team_replied") {
    const last = c.messages.at(-1);
    // Same clock, started at the team's reply: as if the customer's turn ended there.
    const from = last ? [...c.messages, { ...last, from: "customer" as const }] : c.messages;
    return replyDue({ ...c, status: "waiting_for_team", messages: from }, target, now);
  }
  return replyDue(c, target, now);
}

/** Request detail → Change urgency. A reason is required. */
export function changeUrgency(c: Conversation, to: Urgency, reason: string, byAgentId: ID): void {
  const text = reason.trim();
  if (!text) throw new Error("Write why the urgency changes.");
  const rule = ruleFor(c);
  const from = changes.get(c.id)?.from ?? rule.urgency; // keep what the rule said originally
  changes.set(c.id, { from, to, reason: text, byAgentId, at: new Date().toISOString() });
  changed();
}

/** "1h", "4h", "24h" (working hours). */
export const hoursLabel = (h: number) => `${h}h`;
