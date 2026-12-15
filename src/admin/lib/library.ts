/**
 * A5 Chatbot knowledge: the rules behind the page, kept out of the components.
 *
 * Category is the main filter (tabs: All, Payment, Balance, Accounts, Ads, Other). The kind of item is the
 * Type dropdown (Chatbot answers, Technical answers, Saved replies, Most asked):
 *
 * - Chatbot answers  = this team's own answers: what the bot tells customers. Add, edit, turn off.
 * - Technical answers = Ecomdy answers marked technical: product facts every partner sees read only
 *   ("From the dev team"). Ecomdy writes and edits them (here, or from Common issues); turned off = hidden from partners.
 *   Ecomdy's other answers are its own chatbot answers, which partners never see.
 * - Saved replies     = the "/" replies in the reply box. Staff only; customers never see them directly.
 * - Most asked        = this team's customers' top questions this month, and whether the bot answers them.
 */
import { api } from "@shared/api";
import type { AdminViewer, BotAnswer, ID, IssueType, MostAskedItem, Product, SavedReply } from "@shared/types";
import { isShownProduct } from "./requests";
import { changed } from "./store";
import { getSideStats, type SupportStats } from "./requestInfo";

export type LibraryTabId = "chatbot" | "technical" | "saved" | "most-asked";

/** The Type dropdown (in the address as ?tab=, so older links still work). */
export const libraryTabs: { id: LibraryTabId; label: string; empty: string; hasProduct: boolean }[] = [
  { id: "chatbot", label: "Chatbot answers", empty: "No chatbot answers yet. Add one with New answer.", hasProduct: true },
  { id: "technical", label: "Technical answers", empty: "The dev team hasn't shared any answers yet.", hasProduct: true },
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
  // Extra answers (below), so every category has at least 2 on each side.
  "ba-21": "payment", "ba-22": "accounts", "ba-23": "ads", "ba-24": "ads", "ba-25": "other",
  "ba-31": "payment", "ba-32": "payment", "ba-33": "balance", "ba-34": "accounts", "ba-35": "ads", "ba-36": "ads",
  "ba-37": "other", "ba-38": "other",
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

/** Shared by the dev team (read only), not written by this team. */
export const isTechnical = (b: BotAnswer) => b.scope.side === "ecomdy" && b.technical === true;
/** Ecomdy writes technical answers, so only Ecomdy can change them. */
export const canEditTechnical = (viewer: AdminViewer) => viewer.side === "ecomdy";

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
// The shared mock data (Kelly's) has no Ads answers and 1 or 0 in some categories. These add 5 for Brightway
// and 8 for Ecomdy's own chatbot, so every category has at least 2. They live here (not in src/shared), so edits
// and the Live switch on them are saved here too (library.updateAnswer / setActive). Nova Growth has no
// answers in the shared data and gets none here.
const daysAgo = (d: number) => new Date(Date.now() - d * 86400_000).toISOString();
const bright = { side: "partner", partnerId: "pt-bright" } as const;
const ecomdy = { side: "ecomdy" } as const;
type Seed = Omit<BotAnswer, "articleIds" | "updatedAt" | "lastUsedAt"> & { updatedDaysAgo: number; usedDaysAgo: number };
const extraSeed: Seed[] = [
  // Brightway Ads
  { id: "ba-21", scope: bright, productId: "p-topup", question: "Why was my card declined?", alsoMatches: ["card not working", "payment failed"], answer: "Your bank declined the payment. Check the card has enough funds and allows online payments abroad, then try again or use another card.", issueType: "payment", active: true, timesUsed: 37, updatedDaysAgo: 12, usedDaysAgo: 0 },
  { id: "ba-22", scope: bright, productId: "p-ads", question: "How do I add a teammate to my ad account?", alsoMatches: ["give access", "invite someone"], answer: "Go to Ads account → Members, click Invite and enter their email. They get access once they accept.", issueType: "ad_account", active: true, timesUsed: 22, updatedDaysAgo: 20, usedDaysAgo: 1 },
  { id: "ba-23", scope: bright, productId: "p-ads", question: "Why did my ads stop running?", alsoMatches: ["ads paused", "no delivery"], answer: "Ads stop when the balance runs out or the daily budget is reached. Top up or raise the budget, and they start again within a few minutes.", issueType: "ad_account", active: true, timesUsed: 64, updatedDaysAgo: 6, usedDaysAgo: 0 },
  { id: "ba-24", scope: bright, productId: "p-ads", question: "Why was my ad rejected?", alsoMatches: ["ad not approved", "ad disapproved"], answer: "TikTok rejects ads that break its ad policies. Open the ad to see the reason, fix it and submit it again.", issueType: "ad_account", active: true, timesUsed: 8, updatedDaysAgo: 40, usedDaysAgo: 12 },
  { id: "ba-25", scope: bright, productId: null, question: "Can I get help in Vietnamese?", alsoMatches: ["Vietnamese support", "tiếng Việt"], answer: "Yes. Write to us in Vietnamese and our team replies in Vietnamese.", issueType: "general", active: true, timesUsed: 15, updatedDaysAgo: 30, usedDaysAgo: 3 },
  // Ecomdy (its own customers)
  { id: "ba-31", scope: ecomdy, productId: "p-ecomdy-billing", question: "Which payment methods can I use?", alsoMatches: ["how can I pay", "pay by card"], answer: "Card, PayPal, Payoneer, Airwallex, PingPong and USDT. Pick one under Billing → Top up.", issueType: "payment", active: true, timesUsed: 120, updatedDaysAgo: 9, usedDaysAgo: 0 },
  { id: "ba-32", scope: ecomdy, productId: "p-ecomdy-billing", question: "How do I get a VAT invoice?", alsoMatches: ["tax invoice", "invoice with tax number"], answer: "Add your tax number under Billing → Company details. Invoices from then on include it.", issueType: "payment", active: true, timesUsed: 46, updatedDaysAgo: 15, usedDaysAgo: 2 },
  { id: "ba-33", scope: ecomdy, productId: "p-tta", question: "Can I move balance between ad accounts?", alsoMatches: ["transfer balance", "move money"], answer: "Yes. Go to Balance → Transfer, pick the two ad accounts and the amount. It moves straight away.", issueType: "payment", active: true, timesUsed: 58, updatedDaysAgo: 18, usedDaysAgo: 1 },
  { id: "ba-34", scope: ecomdy, productId: "p-ads-manager", question: "How do I connect my TikTok Business Center?", alsoMatches: ["link business center", "connect BC"], answer: "In Ads Manager, go to Settings → Business Center, click Connect and sign in to TikTok.", issueType: "ad_account", active: true, timesUsed: 31, updatedDaysAgo: 25, usedDaysAgo: 4 },
  { id: "ba-35", scope: ecomdy, productId: "p-ads-manager", question: "Why are my ads not spending?", alsoMatches: ["no spend", "zero impressions"], answer: "Check the ad account has balance, the ads are approved and the budget is above TikTok's minimum. New ads can take a few hours to start.", issueType: "ad_account", active: true, timesUsed: 73, updatedDaysAgo: 7, usedDaysAgo: 0 },
  { id: "ba-36", scope: ecomdy, productId: "p-tta", question: "How long does ad review take?", alsoMatches: ["ad pending review"], answer: "Most ads are reviewed within a few hours, and always within 24 hours.", issueType: "ad_account", active: true, timesUsed: 5, updatedDaysAgo: 45, usedDaysAgo: 15 },
  { id: "ba-37", scope: ecomdy, productId: "p-media", question: "How do I book a call with Ecomdy Media?", alsoMatches: ["talk to Ecomdy Media", "book a meeting"], answer: "Open Ecomdy Media → Book a call and pick a time that suits you.", issueType: "pre_sales", active: true, timesUsed: 19, updatedDaysAgo: 22, usedDaysAgo: 2 },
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
const ownScope = (viewer: AdminViewer, b: BotAnswer) =>
  viewer.side === "ecomdy" ? b.scope.side === "ecomdy" : b.scope.side === "partner" && b.scope.partnerId === viewer.partnerId;
const findExtra = (id: ID) => extras().find((b) => b.id === id);

/** The api's answers for this viewer + this side's extra answers. */
export const withExtraAnswers = (viewer: AdminViewer, answers: BotAnswer[]): BotAnswer[] =>
  [...answers, ...extras().filter((b) => ownScope(viewer, b)).map((b) => ({ ...b }))];

// ---------- Chatbot stats (the grey strip on Answers) ----------
/** This side's chatbot this month: rating + customers helped (lib/requestInfo). */
export const chatbotStats = (viewer: AdminViewer): SupportStats | null =>
  getSideStats(viewer.side === "ecomdy" ? "ecomdy" : viewer.partnerId)?.chatbot ?? null;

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

export const library = {
  /** technical: Ecomdy only, e.g. from Common issues. */
  async createAnswer(viewer: AdminViewer, input: Omit<AnswerInput, "active"> & { fromConversationId?: ID; fromMostAskedId?: ID; technical?: boolean }): Promise<BotAnswer> {
    const { productId, fromConversationId, technical, ...rest } = input;
    const body: CreateInput & Pick<BotAnswer, "productId" | "fromConversationId" | "technical"> = {
      ...rest, articleIds: [], productId, fromConversationId: fromConversationId ?? null,
      ...(technical && viewer.side === "ecomdy" ? { technical: true } : {}),
    };
    const b = await api.createBotAnswer(viewer, body);
    changed();
    return b;
  },
  async updateAnswer(viewer: AdminViewer, id: ID, input: AnswerInput): Promise<BotAnswer> {
    const extra = findExtra(id);
    if (extra) { Object.assign(extra, input, { updatedAt: new Date().toISOString() }); changed(); return { ...extra }; }
    const patch: UpdatePatch & Pick<BotAnswer, "productId"> = input;
    const b = await api.updateBotAnswer(viewer, id, patch);
    changed();
    return b;
  },
  async setActive(viewer: AdminViewer, id: ID, active: boolean): Promise<BotAnswer> {
    const extra = findExtra(id);
    if (extra) { Object.assign(extra, { active, updatedAt: new Date().toISOString() }); changed(); return { ...extra }; }
    const b = await api.updateBotAnswer(viewer, id, { active });
    changed();
    return b;
  },
  async createReply(viewer: AdminViewer, input: Pick<SavedReply, "title" | "body" | "issueType">): Promise<SavedReply> {
    const r = await api.createSavedReply(viewer, input);
    changed(); // the "/" menu in Request detail reads saved replies on load
    return r;
  },
  async updateReply(viewer: AdminViewer, id: ID, input: Pick<SavedReply, "title" | "body" | "issueType">): Promise<SavedReply> {
    const r = await api.updateSavedReply(viewer, id, input);
    changed();
    return r;
  },
};
