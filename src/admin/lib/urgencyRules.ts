/**
 * Urgency rules (internal): the chatbot uses them to set each request's urgency and reply time.
 * Customers never see them. Shown in Chatbot knowledge → Urgency rules, with the same category tabs as Answers.
 *
 * - Each side has its own rules: Ecomdy's for Ecomdy's own customers, each partner's for its customers.
 *   A request uses the rules of the side it belongs to (its partner, or Ecomdy), also once escalated.
 * - A request is linked to the rule it matched (lib/requestInfo ruleId). Its urgency and reply deadline come
 *   from that rule, so editing a rule changes every request linked to it.
 * - "Change urgency" on Request detail overrides one request (new urgency + a required reason); the reply time
 *   then follows the new urgency.
 * - Reply time per urgency (Sơn: urgency, not time, is the one source): each side sets its own hours in
 *   Settings → "Reply time per urgency" (defaults Urgent 1h, Normal 4h, Low 24h). The board, the rule form,
 *   Change urgency and every reply due read them, so saving Settings changes all of them.
 * - Reply due = when the request was created + its urgency's reply time. Working hours, like the rest of the admin
 *   (9:00–17:00, Mon–Fri, UTC+7). Paused while waiting for the customer; none once solved.
 * - Appeals don't use this: they have their own "Decide by" (APPEAL_DECIDE_HOURS after the appeal was sent).
 * - Fake and in memory, like the fake api: a page refresh resets everything.
 */
import { addBusinessHours } from "@shared/api";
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
export type ReplyHours = number;
/** Default reply time per urgency, until a side changes it in Settings. */
export const DEFAULT_URGENCY_HOURS: Record<Urgency, ReplyHours> = { urgent: 1, normal: 4, low: 24 };
/** Settings' limits for one reply time (working hours). */
export const REPLY_HOURS_MIN = 1;
export const REPLY_HOURS_MAX = 80; // two working weeks, like the other hour boxes in Settings
/** Appeals: decide within this many working hours of the appeal being sent (their own clock, not the urgency's). */
export const APPEAL_DECIDE_HOURS = 24;

export interface UrgencyRule {
  id: ID;
  category: Category;
  /** Plain text, e.g. "Payment charged twice or failed". */
  text: string;
  urgency: Urgency;
  /** Always this side's reply time for its urgency (Settings): set by add / update / move / Settings, never typed in. */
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
 * Starting rules. The first 5 are Bel's placeholders. The next 2 cover sample requests none of those match
 * (appeals and suspensions, invoices and refunds). 2 more Low ones (feedback, before buying) balance the board.
 * "Other" is last.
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
  { id: "ur-feedback", category: "other", text: "Feedback or idea", urgency: "low", replyHours: 24,
    examples: ["It'd be great if…", "Suggestion for the dashboard"] },
  { id: "ur-before-buying", category: "other", text: "Before buying", urgency: "low", replyHours: 24,
    examples: ["Which plan should I pick?", "How much does it cost?"] },
  { id: FALLBACK_RULE_ID, category: "other", text: "Other", urgency: "normal", replyHours: 4,
    examples: ["Dashboard keeps logging me out", "Pixel not tracking purchases", "The dashboard won't load on my phone"] },
];

// ---------- Reply time per urgency (Settings) ----------

const hoursByScope = new Map<RuleScope, Record<Urgency, ReplyHours>>();
/** This side's reply time for each urgency. */
export const replyHoursOf = (scope: RuleScope): Record<Urgency, ReplyHours> => ({ ...(hoursByScope.get(scope) ?? DEFAULT_URGENCY_HOURS) });
/** This side's reply time for one urgency. */
export const hoursFor = (scope: RuleScope, u: Urgency): ReplyHours => (hoursByScope.get(scope) ?? DEFAULT_URGENCY_HOURS)[u];

/** Settings → Reply time per urgency → Save. Every rule, reply due and the board follow at once. */
export function setReplyHours(scope: RuleScope, hours: Record<Urgency, ReplyHours>): void {
  for (const u of urgencyOrder) {
    const h = hours[u];
    if (!Number.isInteger(h) || h < REPLY_HOURS_MIN || h > REPLY_HOURS_MAX) throw new Error(`Reply times must be whole hours from ${REPLY_HOURS_MIN} to ${REPLY_HOURS_MAX}.`);
  }
  hoursByScope.set(scope, { ...hours });
  rulesOf(scope).forEach((r) => { r.replyHours = hours[r.urgency]; });
  changed();
}

/** Each side starts with its own copy. Changing one side's rules never touches another side's. */
const rulesByScope = new Map<RuleScope, UrgencyRule[]>();
function rulesOf(scope: RuleScope): UrgencyRule[] {
  let list = rulesByScope.get(scope);
  if (!list) {
    list = seed.map((r) => ({ ...r, replyHours: hoursFor(scope, r.urgency), examples: r.examples && [...r.examples] }));
    rulesByScope.set(scope, list);
  }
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
 * No shared word → "Other" (its examples are only shown, never matched: it's what's left over).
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
    const rule = { ...input, replyHours: hoursFor(scope, input.urgency), id: `ur-new-${nextId++}` };
    rulesOf(scope).push(rule);
    changed(); // lists and deadlines re-read
    return rule;
  },
  update(scope: RuleScope, id: ID, input: RuleInput): void {
    const rule = rulesOf(scope).find((r) => r.id === id);
    if (!rule) throw new Error("This rule doesn't exist any more.");
    Object.assign(rule, input, { replyHours: hoursFor(scope, input.urgency) });
    changed();
  },
  /** Board: drag to a column, or "Move to". The reply time follows the new urgency. */
  move(scope: RuleScope, id: ID, urgency: Urgency): void {
    const rule = rulesOf(scope).find((r) => r.id === id);
    if (!rule) throw new Error("This rule doesn't exist any more.");
    rule.urgency = urgency;
    rule.replyHours = hoursFor(scope, urgency);
    changed();
  },
  /** Requests linked to it fall back to "Other" (or Normal 4h if that's gone too). */
  remove(scope: RuleScope, id: ID): void {
    const list = rulesOf(scope);
    const i = list.findIndex((r) => r.id === id);
    if (i >= 0) list.splice(i, 1);
    changed();
  },
};

// ---------- One request's urgency ----------

/** Used when a request's rule and the side's "Other" rule are both deleted. */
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

/** The rule a request matched: its ruleId on its own side, else that side's "Other". */
export function ruleFor(c: Conversation): UrgencyRule {
  const list = rulesOf(scopeOfRequest(c));
  const id = getRequestInfo(c.id)?.ruleId;
  return list.find((r) => r.id === id) ?? list.find((r) => r.id === FALLBACK_RULE_ID) ?? NO_RULE;
}

export function urgencyOf(c: Conversation): RequestUrgency {
  const rule = ruleFor(c);
  const change = changes.get(c.id) ?? null;
  const urgency = change ? change.to : rule.urgency;
  return { urgency, replyHours: hoursFor(scopeOfRequest(c), urgency), rule, change };
}

/**
 * When a reply is due (Sơn: urgency, not time): created time + the reply time of the request's urgency
 * (this side's Settings), in working hours. One rule for every request that needs a reply (Needs reply and
 * In progress, escalated ones too). Waiting for customer: paused (no due). Solved, closed or still with the chatbot: none.
 * Appeals use their own "Decide by" instead (lib/requests appealDecideBy).
 */
export function ruleReplyDue(c: Conversation, now: Date = new Date()): ReplyDue {
  // Only while the team owes a reply: a sent reply ("team_replied") stops the clock, and so does waiting for the customer.
  if (c.status !== "waiting_for_team") return { dueAt: null, overdue: false };
  const due = addBusinessHours(c.createdAt, urgencyOf(c).replyHours);
  return { dueAt: due.toISOString(), overdue: due.getTime() < now.getTime() };
}

/** Change urgency (request page, lists). A reason is required. Returns a function that puts the old urgency back (Undo). */
export function changeUrgency(c: Conversation, to: Urgency, reason: string, byAgentId: ID): () => void {
  const text = reason.trim();
  if (!text) throw new Error("Write why the urgency changes.");
  const rule = ruleFor(c);
  const before = changes.get(c.id);
  const from = before?.from ?? rule.urgency; // keep what the rule said originally
  changes.set(c.id, { from, to, reason: text, byAgentId, at: new Date().toISOString() });
  changed();
  return () => {
    if (before) changes.set(c.id, before); else changes.delete(c.id);
    changed();
  };
}

/** "1h", "4h", "24h" (working hours). */
export const hoursLabel = (h: number) => `${h}h`;
