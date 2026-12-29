/**
 * Urgency rules (internal): the chatbot uses them to set each request's urgency and reply time.
 * Customers never see them. Shown in Chatbot knowledge → Urgency rules, with the same category tabs as Answers.
 *
 * - One set of rules for every customer, partners' customers included.
 * - A request is linked to the rule it matched (lib/requestInfo ruleId). Its urgency and reply deadline come
 *   from that rule, so editing a rule changes every request linked to it.
 * - "Change urgency" on Request detail overrides one request (at once, with Undo); the reply time
 *   then follows the new urgency.
 * - Reply time per urgency (Sơn: urgency, not time, is the one source): the hours are set in
 *   Settings → "Reply time per urgency" (defaults Urgent 1h, Normal 4h, Low 24h). The board, the rule form,
 *   Change urgency and every reply due read them, so saving Settings changes all of them.
 * - Reply due = when the request was created + its urgency's reply time. Working hours, like the rest of the admin
 *   (9:00–17:00, Mon–Fri, UTC+7). Paused while waiting for the customer; none once solved.
 * - Appeals don't use this: they have their own "Decide by" (APPEAL_DECIDE_HOURS after the appeal was sent).
 * - Fake and in memory, like the fake api: a page refresh resets everything.
 */
import { addBusinessHours, canAct } from "@shared/api";
import { me } from "./me";
import { checkEcomdy } from "./settings";
import type { Conversation, ID, ReplyDue } from "@shared/types";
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
/** Default reply time per urgency, until an Admin changes it in Settings. */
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
  /** Always the reply time for its urgency (Settings): set by add / update / move / Settings, never typed in. */
  replyHours: ReplyHours;
  /** 2–3 things a customer might write that trigger it (shown small on the card; Test a message matches them too). */
  examples?: string[];
}

/** What the rule form sends. The reply time comes from the urgency. Examples are kept when a rule is edited. */
export type RuleInput = Omit<UrgencyRule, "id" | "replyHours" | "examples">;

/** The fallback rule's id. A request whose rule was deleted uses it. */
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

let hours: Record<Urgency, ReplyHours> = { ...DEFAULT_URGENCY_HOURS };
/** The reply time for each urgency. */
export const replyHours = (): Record<Urgency, ReplyHours> => ({ ...hours });
/** The reply time for one urgency. */
export const hoursFor = (u: Urgency): ReplyHours => hours[u];

/** Settings → Reply time per urgency → Save. Every rule, reply due and the board follow at once. */
export function setReplyHours(next: Record<Urgency, ReplyHours>): void {
  checkEcomdy();
  for (const u of urgencyOrder) {
    const h = next[u];
    if (!Number.isInteger(h) || h < REPLY_HOURS_MIN || h > REPLY_HOURS_MAX) throw new Error(`Reply times must be whole hours from ${REPLY_HOURS_MIN} to ${REPLY_HOURS_MAX}.`);
  }
  hours = { ...next };
  rules.forEach((r) => { r.replyHours = hours[r.urgency]; });
  changed();
}

const rules: UrgencyRule[] = seed.map((r) => ({ ...r }));

/** The rules: Urgent first, then by category, then A–Z. */
export function listRules(): UrgencyRule[] {
  return [...rules].sort((a, b) =>
    urgencyRank[a.urgency] - urgencyRank[b.urgency] || a.category.localeCompare(b.category) || a.text.localeCompare(b.text));
}

/** How many requests are linked to the rule (for the delete confirm). */
export function linkedCount(rule: UrgencyRule, conversations: Conversation[]): number {
  return conversations.filter((c) => getRequestInfo(c.id)?.ruleId === rule.id).length;
}

/**
 * How many requests matched the rule "this week": created in the last 7 days (a rolling week, so
 * the count doesn't drop to 0 every Monday morning). Only requests the chatbot handed over (not still with the bot)
 * and linked to the rule (lib/requestInfo ruleId) count. Note: the Overview chart's week starts on Monday instead.
 */
export function matchedThisWeek(rule: UrgencyRule, conversations: Conversation[], now: Date = new Date()): number {
  const from = now.getTime() - 7 * 86400_000;
  return conversations.filter((c) => {
    const at = new Date(c.createdAt).getTime();
    return c.status !== "bot_answering" && getRequestInfo(c.id)?.ruleId === rule.id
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
export function previewMatch(message: string): UrgencyRule {
  const said = words(message);
  let best: { rule: UrgencyRule; score: number } | null = null;
  for (const rule of listRules()) { // Urgent first, so the first of a tie is the most urgent
    if (rule.id === FALLBACK_RULE_ID) continue;
    const shared = (text: string) => words(text).filter((w) => said.some((m) => sameWord(w, m))).length;
    const score = Math.max(shared(rule.text), ...(rule.examples ?? []).map(shared));
    if (score > 0 && (!best || score > best.score)) best = { rule, score };
  }
  return best?.rule ?? rules.find((r) => r.id === FALLBACK_RULE_ID) ?? NO_RULE;
}

let nextId = 1;
export const urgencyRules = {
  add(input: RuleInput): UrgencyRule {
    checkEcomdy();
    const rule = { ...input, replyHours: hoursFor(input.urgency), id: `ur-new-${nextId++}` };
    rules.push(rule);
    changed(); // lists and deadlines re-read
    return rule;
  },
  update(id: ID, input: RuleInput): void {
    checkEcomdy();
    const rule = rules.find((r) => r.id === id);
    if (!rule) throw new Error("This rule doesn't exist any more.");
    Object.assign(rule, input, { replyHours: hoursFor(input.urgency) });
    changed();
  },
  /** Board: drag to a column, or "Move to". The reply time follows the new urgency. */
  move(id: ID, urgency: Urgency): void {
    checkEcomdy();
    const rule = rules.find((r) => r.id === id);
    if (!rule) throw new Error("This rule doesn't exist any more.");
    rule.urgency = urgency;
    rule.replyHours = hoursFor(urgency);
    changed();
  },
  /** Requests linked to it fall back to "Other" (or Normal 4h if that's gone too). */
  remove(id: ID): void {
    checkEcomdy();
    const i = rules.findIndex((r) => r.id === id);
    if (i >= 0) rules.splice(i, 1);
    changed();
  },
};

// ---------- One request's urgency ----------

/** Used when a request's rule and the "Other" rule are both deleted. */
const NO_RULE: UrgencyRule = { id: "none", category: "other", text: "No rule matched", urgency: "normal", replyHours: 4 };

export interface UrgencyChange { from: Urgency; to: Urgency; byAgentId: ID; at: string }
const changes = new Map<ID, UrgencyChange>();

export interface RequestUrgency {
  urgency: Urgency;
  replyHours: ReplyHours;
  /** The rule it matched. */
  rule: UrgencyRule;
  /** Set when someone changed the urgency by hand. */
  change: UrgencyChange | null;
}

/** The rule a request matched: its ruleId, else "Other". */
export function ruleFor(c: Conversation): UrgencyRule {
  const id = getRequestInfo(c.id)?.ruleId;
  return rules.find((r) => r.id === id) ?? rules.find((r) => r.id === FALLBACK_RULE_ID) ?? NO_RULE;
}

export function urgencyOf(c: Conversation): RequestUrgency {
  const rule = ruleFor(c);
  const change = changes.get(c.id) ?? null;
  const urgency = change ? change.to : rule.urgency;
  return { urgency, replyHours: hoursFor(urgency), rule, change };
}

/**
 * When a reply is due (Sơn: urgency, not time): created time + the reply time of the request's urgency
 * (Settings), in working hours. One rule for every request that needs a reply (Needs reply and
 * In progress). Waiting for customer: paused (no due). Solved, closed or still with the chatbot: none.
 * Appeals use their own "Decide by" instead (lib/requests appealDecideBy).
 */
export function ruleReplyDue(c: Conversation, now: Date = new Date()): ReplyDue {
  // Only while the team owes a reply: a sent reply ("team_replied") stops the clock, and so does waiting for the customer.
  if (c.status !== "waiting_for_team") return { dueAt: null, overdue: false };
  const due = addBusinessHours(c.createdAt, urgencyOf(c).replyHours);
  return { dueAt: due.toISOString(), overdue: due.getTime() < now.getTime() };
}

/** Change urgency (request page, lists). Returns a function that puts the old urgency back (Undo). */
export function changeUrgency(c: Conversation, to: Urgency, byAgentId: ID): () => void {
  if (!canAct(me, c)) throw new Error("Another team is handling this request now.");
  const rule = ruleFor(c);
  const before = changes.get(c.id);
  const from = before?.to ?? rule.urgency; // the urgency it had just now, like the history line
  changes.set(c.id, { from, to, byAgentId, at: new Date().toISOString() });
  changed();
  return () => {
    if (before) changes.set(c.id, before); else changes.delete(c.id);
    changed();
  };
}

/** "1h", "4h", "24h" (working hours). */
export const hoursLabel = (h: number) => `${h}h`;
