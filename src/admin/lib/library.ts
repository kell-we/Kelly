/**
 * A5 Chatbot knowledge: the rules behind the page, kept out of the components.
 *
 * Category is the main filter (tabs: All, Payment, Balance, Accounts, Ads, Other). The kind of item is the
 * Type dropdown (Chatbot answers, Technical answers, Saved replies, Most asked):
 *
 * - Chatbot answers  = what the bot tells customers. Add, edit, turn off.
 * - Technical answers = product facts from the dev team ("From the dev team"). Turned off = the chatbot doesn't use it.
 * - Saved replies     = the "/" replies in the reply box. Staff only; customers never see them directly.
 * - Most asked        = customers' top questions this month, and whether the bot answers them.
 */
import { api } from "@shared/api";
import type { BotAnswer, ID, IssueType, MostAskedItem, Product, SavedReply } from "@shared/types";
import { isShownProduct } from "./requests";
import type { Viewer } from "./me";
import { changed } from "./store";
import { teamStats, type SupportStats } from "./requestInfo";

export type LibraryTabId = "chatbot" | "technical" | "saved" | "most-asked";

/** The Type dropdown (in the address as ?tab=, so older links still work). */
export const libraryTabs: { id: LibraryTabId; label: string; empty: string; hasProduct: boolean }[] = [
  { id: "chatbot", label: "Chatbot answers", empty: "No chatbot answers yet. Add one with New answer.", hasProduct: true },
  { id: "technical", label: "Technical answers", empty: "No technical answers yet.", hasProduct: true },
  { id: "saved", label: "Saved replies", empty: "No saved replies yet. Add one, then type / in a reply to use it.", hasProduct: false },
  { id: "most-asked", label: "Most asked", empty: "No questions from your customers this month.", hasProduct: true },
];

export const isLibraryTab = (v: string | null): v is LibraryTabId => libraryTabs.some((t) => t.id === v);

// ---------- Categories (the main filter) ----------
// Payment = charges, cards, refunds, invoices · Balance = top-ups and the balance
// Accounts = ad account setup, access, review, settings · Ads = ads running or stopping · Other = everything else.
export type Category = "payment" | "balance" | "accounts" | "ads" | "other";
export type CategoryTab = "all" | Category;

export const categoryTabs: { id: CategoryTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "payment", label: "Payment" },
  { id: "balance", label: "Balance" },
  { id: "accounts", label: "Accounts" },
  { id: "ads", label: "Ads" },
  { id: "other", label: "Other" },
];
export const isCategoryTab = (v: string | null): v is CategoryTab => categoryTabs.some((t) => t.id === v);

/**
 * A category for every item in the sample data (admin only: the items themselves live in src/shared, Kelly's).
 * Chatbot + technical answers (ba-*), saved replies (sr-*), most asked (ma-*).
 */
const sampleCategory: Record<ID, Category> = {
  "ba-1": "balance", "ba-2": "accounts", "ba-3": "other", "ba-5": "balance", "ba-6": "payment",
  "ba-7": "accounts", "ba-8": "balance", "ba-9": "accounts",
  // Extra answers (below), so the category counts differ. Chatbot answers per category (All = the sum):
  // Payment 3, Balance 2, Accounts 3, Ads 4, Other 2 (= 14).
  "ba-31": "payment", "ba-32": "payment", "ba-33": "balance", "ba-34": "accounts", "ba-35": "ads", "ba-36": "ads",
  "ba-37": "other", "ba-38": "other", "ba-39": "payment", "ba-40": "accounts", "ba-41": "ads", "ba-42": "ads",
  "sr-1": "payment", "sr-2": "balance", "sr-3": "accounts", "sr-4": "accounts", "sr-5": "payment", "sr-6": "accounts",
  "ma-1": "balance", "ma-2": "payment", "ma-3": "accounts", "ma-4": "accounts", "ma-5": "balance", "ma-6": "payment",
  "ma-7": "payment", "ma-8": "ads", "ma-9": "accounts", "ma-10": "balance",
};

/**
 * An item's category: from the list above, else guessed for items added in the app
 * (top-up / balance words → Balance, then by topic: payment → Payment, ad account or block → Accounts).
 */
export function categoryOf(id: ID, issueType: IssueType | null | undefined, ...texts: (string | null | undefined)[]): Category {
  if (sampleCategory[id]) return sampleCategory[id];
  if (/top.?up|balance/i.test(texts.filter(Boolean).join(" "))) return "balance";
  if (issueType === "payment") return "payment";
  if (issueType === "ad_account" || issueType === "account_blocked") return "accounts";
  return "other";
}

export const TECHNICAL_LABEL = "From the dev team";
/** "Not used this week": the same 7 days the urgency rules count ("Used 3 times this week"). */
export const NOT_USED_DAYS = 7;

/** A product fact from the dev team. */
export const isTechnical = (b: BotAnswer) => b.scope.side === "ecomdy" && b.technical === true;

/** "Not used this week": the bot hasn't used it in 7+ days (or never, if it's older than that). */
export function notUsedThisWeek(b: BotAnswer, now: Date = new Date()): boolean {
  const since = b.lastUsedAt ?? b.updatedAt; // never used: count from when it was written
  return now.getTime() - new Date(since).getTime() >= NOT_USED_DAYS * 86400_000;
}

/** Product name, "All products" when an answer isn't tied to one, "—" for a product we don't show. */
export function productLabel(products: Product[], id: ID | null | undefined): string {
  if (!id) return "All products";
  const p = products.find((x) => x.id === id);
  return p && isShownProduct(p) ? p.name : "—";
}

/** An answer with no product applies to every product, so it stays in a product filter. */
export const matchesProduct = (productId: ID | null | undefined, filter: string) => !filter || !productId || productId === filter;

export function matchesSearch(q: string, ...texts: (string | null | undefined)[]): boolean {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = texts.filter(Boolean).join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

export const issueLabel: Record<IssueType, string> = {
  payment: "Payment",
  ad_account: "Ad account",
  account_blocked: "Account blocked",
  general: "General",
  pre_sales: "Before buying",
};

/** "20 Nov", like the other admin pages (working clock, UTC+7). */
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Ho_Chi_Minh" });

// ---------- Sample data fix (admin view only) ----------
// The shared mock data (src/shared/mock/data.ts, Kelly's) has ba-8 "My top-up isn't showing" (from request #c-1),
// a near-copy of ba-5 "My bank transfer top-up isn't showing". Bel, 10 Dec 2026: show a different top-up question.
// Applied when Chatbot knowledge loads, only while the text is still the old one, so an edit saved from the
// form wins. Most asked ma-10 points at ba-8, so its question changes with it. Remove once the mock data is updated.
const OLD_TOPUP_QUESTION = "My top-up isn't showing";
const REFUND_QUESTION = "Why was my top-up refunded?";
const REFUND_ANSWER =
  "We refund a top-up when the payment details don't match your account, for example a missing payment reference. " +
  "The money goes back to where it came from in 3–5 working days. Balance → History shows the reason.";

export const withSampleAnswer = (b: BotAnswer): BotAnswer =>
  b.id === "ba-8" && b.question === OLD_TOPUP_QUESTION
    ? { ...b, question: REFUND_QUESTION, alsoMatches: ["top-up refunded", "money sent back"], answer: REFUND_ANSWER }
    : b;

export const withSampleQuestion = (m: MostAskedItem): MostAskedItem =>
  m.id === "ma-10" && m.question === OLD_TOPUP_QUESTION ? { ...m, question: REFUND_QUESTION } : m;

// ---------- Extra sample answers (admin view only) ----------
// The shared mock data (Kelly's) has no Ads answers and 1 or 0 in some categories. These add 12, so every category has some and the counts differ (see sampleCategory).
// "What are your support hours?" (ba-38) is turned off, so the Off state shows. They live here (not in src/shared), so edits
// and the Live switch on them are saved here too (library.updateAnswer / setActive).
const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000).toISOString();
const ecomdy = { side: "ecomdy" } as const;
type Seed = Omit<BotAnswer, "articleIds" | "updatedAt" | "lastUsedAt"> & { updatedDaysAgo: number; usedDaysAgo: number };
const extraSeed: Seed[] = [
  { id: "ba-31", scope: ecomdy, productId: "p-ecomdy-billing", question: "Which payment methods can I use?", alsoMatches: ["how can I pay", "pay by card"], answer: "Card, PayPal, Payoneer, Airwallex, PingPong and USDT. Pick one under Billing → Top up.", issueType: "payment", active: true, timesUsed: 120, updatedDaysAgo: 9, usedDaysAgo: 0 },
  { id: "ba-32", scope: ecomdy, productId: "p-ecomdy-billing", question: "How do I get a VAT invoice?", alsoMatches: ["tax invoice", "invoice with tax number"], answer: "Add your tax number under Billing → Company details. Invoices from then on include it.", issueType: "payment", active: true, timesUsed: 46, updatedDaysAgo: 15, usedDaysAgo: 2 },
  { id: "ba-33", scope: ecomdy, productId: "p-tta", question: "Can I move balance between ad accounts?", alsoMatches: ["transfer balance", "move money"], answer: "Yes. Go to Balance → Transfer, pick the two ad accounts and the amount. It moves straight away.", issueType: "payment", active: true, timesUsed: 58, updatedDaysAgo: 18, usedDaysAgo: 1 },
  { id: "ba-34", scope: ecomdy, productId: "p-ads-manager", question: "How do I connect my TikTok Business Center?", alsoMatches: ["link business center", "connect BC"], answer: "In Ads Manager, go to Settings → Business Center, click Connect and sign in to TikTok.", issueType: "ad_account", active: true, timesUsed: 31, updatedDaysAgo: 25, usedDaysAgo: 4 },
  { id: "ba-35", scope: ecomdy, productId: "p-ads-manager", question: "Why are my ads not spending?", alsoMatches: ["no spend", "zero impressions"], answer: "Check the ad account has balance, the ads are approved and the budget is above TikTok's minimum. New ads can take a few hours to start.", issueType: "ad_account", active: true, timesUsed: 73, updatedDaysAgo: 7, usedDaysAgo: 0 },
  { id: "ba-36", scope: ecomdy, productId: "p-tta", question: "How long does ad review take?", alsoMatches: ["ad pending review"], answer: "Most ads are reviewed within a few hours, and always within 24 hours.", issueType: "ad_account", active: true, timesUsed: 5, updatedDaysAgo: 45, usedDaysAgo: 15 },
  { id: "ba-37", scope: ecomdy, productId: "p-media", question: "How do I book a call with Ecomdy Media?", alsoMatches: ["talk to Ecomdy Media", "book a meeting"], answer: "Open Ecomdy Media → Book a call and pick a time that suits you.", issueType: "pre_sales", active: true, timesUsed: 19, updatedDaysAgo: 22, usedDaysAgo: 2 },
  { id: "ba-39", scope: ecomdy, productId: "p-ecomdy-billing", question: "Why was I charged a fee on my top-up?", alsoMatches: ["top-up fee", "service fee"], answer: "Each payment method has a small fee. Billing → Top up shows it before you pay, and Balance → History lists it after.", issueType: "payment", active: true, timesUsed: 34, updatedDaysAgo: 11, usedDaysAgo: 1 },
  { id: "ba-40", scope: ecomdy, productId: "p-ads-manager", question: "How do I give my agency access to Ads Manager?", alsoMatches: ["agency access", "add a partner"], answer: "Go to Settings → Members, click Invite and enter the agency's email. Pick what they can see before you send it.", issueType: "ad_account", active: true, timesUsed: 16, updatedDaysAgo: 19, usedDaysAgo: 3 },
  { id: "ba-41", scope: ecomdy, productId: "p-ads-manager", question: "Why did my ad stop after I edited it?", alsoMatches: ["ad paused after edit", "ad in review again"], answer: "Editing an ad sends it back to review. It starts again once it's approved, usually within a few hours.", issueType: "ad_account", active: true, timesUsed: 42, updatedDaysAgo: 8, usedDaysAgo: 0 },
  { id: "ba-42", scope: ecomdy, productId: "p-tta", question: "What's the minimum daily budget?", alsoMatches: ["lowest budget", "budget too low"], answer: "TikTok's minimum is $50 a day per campaign and $20 a day per ad group.", issueType: "ad_account", active: true, timesUsed: 25, updatedDaysAgo: 16, usedDaysAgo: 2 },
  { id: "ba-38", scope: ecomdy, productId: null, question: "What are your support hours?", alsoMatches: ["when are you open"], answer: "Our team replies Monday to Saturday, 8:00 to 22:00 (Vietnam time). The chatbot answers any time.", issueType: "general", active: false, timesUsed: 4, updatedDaysAgo: 50, usedDaysAgo: 40 },
];

/** Built once per page load (dates count from now), then edited in place. */
let extraAnswers: BotAnswer[] | null = null;
function extras(): BotAnswer[] {
  extraAnswers ??= extraSeed.map(({ updatedDaysAgo, usedDaysAgo, ...b }) => ({
    ...b, articleIds: [], updatedAt: daysAgo(updatedDaysAgo), lastUsedAt: daysAgo(usedDaysAgo),
  }));
  return extraAnswers;
}
const findExtra = (id: ID) => extras().find((b) => b.id === id);

/** The api's answers + the extra ones. */
export const withExtraAnswers = (answers: BotAnswer[]): BotAnswer[] => [...answers, ...extras().map((b) => ({ ...b }))];

// ---------- Chatbot stats (the grey strip on Answers) ----------
/** The chatbot this month: rating + customers helped (lib/requestInfo). */
export const chatbotStats: SupportStats = teamStats.chatbot;

// ---------- Saving ----------
// The api's create/update types don't list the new optional fields (productId, fromConversationId) yet,
// but it stores every field it's given. These wrappers pass them on without editing Kelly's api.

export interface AnswerInput {
  question: string;
  alsoMatches: string[];
  answer: string;
  productId: ID | null;
  issueType: IssueType | null;
  active: boolean;
}

type CreateInput = Parameters<typeof api.createBotAnswer>[1];
type UpdatePatch = Parameters<typeof api.updateBotAnswer>[2];

/**
 * Answers added from Common issues: the "From Common issues" tag. Kept here because the shared
 * BotAnswer type has no field for it.
 */
const fromCommonIssues = new Set<ID>();
export const isFromCommonIssues = (b: BotAnswer) => fromCommonIssues.has(b.id);

export const library = {
  /** fromCommonIssues: tagged "From Common issues". */
  async createAnswer(viewer: Viewer, input: Omit<AnswerInput, "active"> & { fromConversationId?: ID; fromMostAskedId?: ID; technical?: boolean; fromCommonIssues?: boolean }): Promise<BotAnswer> {
    const { productId, fromConversationId, technical, fromCommonIssues: fromCI, ...rest } = input;
    const body: CreateInput & Pick<BotAnswer, "productId" | "fromConversationId" | "technical"> = {
      ...rest, articleIds: [], productId, fromConversationId: fromConversationId ?? null,
      ...(technical ? { technical: true } : {}),
    };
    const b = await api.createBotAnswer(viewer, body);
    if (fromCI) fromCommonIssues.add(b.id);
    changed();
    return b;
  },
  async updateAnswer(viewer: Viewer, id: ID, input: AnswerInput): Promise<BotAnswer> {
    const extra = findExtra(id);
    if (extra) { Object.assign(extra, input, { updatedAt: new Date().toISOString() }); changed(); return { ...extra }; }
    const patch: UpdatePatch & Pick<BotAnswer, "productId"> = input;
    const b = await api.updateBotAnswer(viewer, id, patch);
    changed();
    return b;
  },
  async setActive(viewer: Viewer, id: ID, active: boolean): Promise<BotAnswer> {
    const extra = findExtra(id);
    if (extra) { Object.assign(extra, { active, updatedAt: new Date().toISOString() }); changed(); return { ...extra }; }
    const b = await api.updateBotAnswer(viewer, id, { active });
    changed();
    return b;
  },
  async createReply(viewer: Viewer, input: Pick<SavedReply, "title" | "body" | "issueType">): Promise<SavedReply> {
    const r = await api.createSavedReply(viewer, input);
    changed(); // the "/" menu in Request detail reads saved replies on load
    return r;
  },
  async updateReply(viewer: Viewer, id: ID, input: Pick<SavedReply, "title" | "body" | "issueType">): Promise<SavedReply> {
    const r = await api.updateSavedReply(viewer, id, input);
    changed();
    return r;
  },
};
