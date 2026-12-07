/**
 * Fake API. Every screen talks to data ONLY through `api`.
 * When the backend team's real API is available, rewrite this one file
 * (keep the same function names and return types); the screens don't change.
 *
 * Owner: Kelly. Bel also reviews changes, because the admin screens call these functions.
 *
 * Dev helpers (try them in the browser console or a test):
 *   api.dev.setDelay(2000)    // slow network → test loading states
 *   api.dev.failNext()        // next call throws → test error states
 *   api.dev.reset()           // back to the original mock data
 */
import * as seed from "../mock/data";
import type {
  AccountBlock, Agent, Appeal, Article, ArticleFeedback, Conversation, ConversationStatus,
  Customer, HelpService, ID, InternalNote, IssueType, Message, Product,
} from "../types";

// ---------- In-memory store (copied so reset() works) ----------

const clone = <T,>(v: T): T => structuredClone(v);
const fresh = () => ({
  products: clone(seed.products),
  agents: clone(seed.agents),
  helpServices: clone(seed.helpServices),
  articles: clone(seed.articles),
  articleFeedback: [] as ArticleFeedback[],
  conversations: clone(seed.conversations),
  blocks: clone(seed.blocks),
  appeals: clone(seed.appeals),
  internalNotes: clone(seed.internalNotes),
});
let db = fresh();

/** Thrown when something doesn't exist (e.g. an article was removed). Screens show "moved" states for this. */
export class NotFoundError extends Error {}

let delayMs = 400;
let failNext = false;
let nextId = 1000;
const newId = (prefix: string) => `${prefix}-${nextId++}`;
const now = () => new Date().toISOString();

async function respond<T>(fn: () => T): Promise<T> {
  await new Promise((r) => setTimeout(r, delayMs));
  if (failNext) {
    failNext = false;
    throw new Error("Couldn't connect. Check your connection and try again.");
  }
  return clone(fn());
}

function mustFind<T extends { id: ID }>(list: T[], id: ID, what: string): T {
  const item = list.find((x) => x.id === id);
  if (!item) throw new NotFoundError(`${what} not found`);
  return item;
}

// ---------- Live updates ----------
// Lets the customer chat see a team reply sent from the admin view straight away
// ("same chat thread"). The real backend will likely use websockets or polling.

type Listener = (c: Conversation) => void;
const listeners = new Map<ID, Set<Listener>>();
function emit(c: Conversation) {
  listeners.get(c.id)?.forEach((fn) => fn(clone(c)));
}

function addMessage(c: Conversation, m: Omit<Message, "id" | "conversationId" | "sentAt">) {
  const msg: Message = { ...m, id: newId("m"), conversationId: c.id, sentAt: now() };
  c.messages.push(msg);
  c.updatedAt = msg.sentAt;
  return msg;
}

// ---------- Search ----------

const STOP = new Set(["the", "and", "for", "how", "can", "does", "what", "why", "was", "are", "you", "your", "my", "is", "do", "an", "a", "i", "to", "of", "in", "it", "on"]);
const words = (t: string) => t.toLowerCase().match(/[a-z0-9-]+/g)?.filter((w) => w.length > 1 && !STOP.has(w)) ?? [];

function searchLocal(query: string, serviceId?: ID): Article[] {
  const q = words(query);
  if (q.length === 0) return [];
  return db.articles
    .filter((a) => !serviceId || a.serviceId === serviceId)
    .map((a) => {
      const service = db.helpServices.find((sv) => sv.id === a.serviceId)?.name ?? "";
      const title = words(a.title);
      const rest = words(`${a.summary} ${service}`);
      const hit = (w: string, list: string[]) => list.some((x) => x.startsWith(w) || w.startsWith(x));
      const score = q.reduce((n, w) => n + (hit(w, title) ? 2 : hit(w, rest) ? 1 : 0), 0);
      return { a, score };
    })
    .filter((x) => x.score > 0)
    .sort((x, y) => y.score - x.score)
    .map((x) => x.a);
}

// ---------- API ----------

export const api = {
  // --- Both views ---
  listProducts: () => respond<Product[]>(() => db.products),
  listAgents: () => respond<Agent[]>(() => db.agents),
  getConversation: (id: ID) => respond<Conversation>(() => mustFind(db.conversations, id, "Conversation")),

  /** Subscribe to changes on one conversation. Returns an unsubscribe function. */
  watchConversation(id: ID, fn: Listener): () => void {
    if (!listeners.has(id)) listeners.set(id, new Set());
    listeners.get(id)!.add(fn);
    return () => listeners.get(id)?.delete(fn);
  },

  // --- Help center (customer website + bot answers) ---
  listHelpServices: () => respond<HelpService[]>(() => db.helpServices),
  getHelpService: (slug: string) =>
    respond<HelpService>(() => {
      const sv = db.helpServices.find((x) => x.slug === slug);
      if (!sv) throw new NotFoundError("Service not found");
      return sv;
    }),

  /** All articles, or only one service's. */
  listArticles: (filter: { serviceId?: ID } = {}) =>
    respond<Article[]>(() => db.articles.filter((a) => !filter.serviceId || a.serviceId === filter.serviceId)),

  getArticle: (slug: string) =>
    respond<Article>(() => {
      const a = db.articles.find((x) => x.slug === slug);
      if (!a) throw new NotFoundError("Article not found");
      return a;
    }),

  /** Other articles in the same service (D3 "Related"). */
  listRelatedArticles: (articleId: ID, limit = 2) =>
    respond<Article[]>(() => {
      const a = mustFind(db.articles, articleId, "Article");
      return db.articles.filter((x) => x.serviceId === a.serviceId && x.id !== a.id).slice(0, limit);
    }),

  /**
   * Word search over title, summary and service name, best matches first.
   * The real backend will probably use AI search; keep the same signature.
   */
  searchArticles: (query: string, filter: { serviceId?: ID } = {}) =>
    respond<Article[]>(() => searchLocal(query, filter.serviceId)),

  listPopularArticles: () =>
    respond<Article[]>(() => seed.popularArticleIds.map((id) => mustFind(db.articles, id, "Article"))),

  listPopularSearches: () => respond<string[]>(() => seed.popularSearches),

  /** "Did this answer your question?" Yes / No. */
  sendArticleFeedback: (articleId: ID, helpful: boolean) =>
    respond<ArticleFeedback>(() => {
      mustFind(db.articles, articleId, "Article");
      const f: ArticleFeedback = { articleId, helpful, sentAt: now() };
      db.articleFeedback.push(f);
      return f;
    }),

  // --- Customer view ---
  /** A1: the bot asks for an email; the AI checks if it's signed up to any product. */
  checkEmail: (email: string) =>
    respond<Customer>(() => {
      const known = db.conversations.find((c) => c.customer.email === email.trim().toLowerCase());
      return known ? known.customer : { email: email.trim().toLowerCase(), knownAccount: false, productIds: [] };
    }),

  startConversation: (input: { customer: Customer; productId: ID | null; entry: Conversation["entry"]; issueType: IssueType | null; text: string }) =>
    respond<Conversation>(() => {
      const c: Conversation = {
        id: newId("c"), customer: input.customer, productId: input.productId, entry: input.entry,
        issueType: input.issueType, status: "bot_answering", assigneeId: null, appealId: null,
        messages: [], createdAt: now(), updatedAt: now(),
      };
      addMessage(c, { from: "customer", text: input.text });
      db.conversations.push(c);
      return c;
    }),

  sendCustomerMessage: (conversationId: ID, text: string) =>
    respond<Conversation>(() => {
      const c = mustFind(db.conversations, conversationId, "Conversation");
      addMessage(c, { from: "customer", text });
      emit(c);
      return c;
    }),

  /** A6 "Yes, solved" or "Reopen if not solved". */
  setSolvedByCustomer: (conversationId: ID, solved: boolean) =>
    respond<Conversation>(() => {
      const c = mustFind(db.conversations, conversationId, "Conversation");
      c.status = solved ? "solved" : "waiting_for_team";
      c.updatedAt = now();
      emit(c);
      return c;
    }),

  /** C1: the block notice for this customer + product, if any. */
  getBlock: (customerEmail: string, productId: ID) =>
    respond<AccountBlock | null>(
      () => db.blocks.find((b) => b.customerEmail === customerEmail && b.productId === productId) ?? null,
    ),

  /** C3 → C4: send an appeal. Creates the conversation that carries it. */
  submitAppeal: (input: { blockId: ID; explanation: string; proof: Appeal["proof"] }) =>
    respond<Appeal>(() => {
      const block = mustFind(db.blocks, input.blockId, "Block");
      const c: Conversation = {
        id: newId("c"), customer: { email: block.customerEmail, knownAccount: true, productIds: [block.productId] },
        productId: block.productId, entry: "product_chat", issueType: "account_blocked",
        status: "waiting_for_team", assigneeId: null, appealId: null, messages: [], createdAt: now(), updatedAt: now(),
      };
      const appeal: Appeal = {
        id: newId("ap"), blockId: block.id, conversationId: c.id, explanation: input.explanation,
        proof: input.proof, status: "sent", decisionReason: null, decidedBy: null, sentAt: now(), decidedAt: null,
      };
      c.appealId = appeal.id;
      addMessage(c, { from: "customer", text: input.explanation, attachments: input.proof });
      addMessage(c, { from: "bot", text: "Your appeal is sent. The team will reply here." });
      db.conversations.push(c);
      db.appeals.push(appeal);
      return appeal;
    }),

  getAppeal: (id: ID) => respond<Appeal>(() => mustFind(db.appeals, id, "Appeal")),

  // --- Admin view ---
  listConversations: (filter: { status?: ConversationStatus[]; assigneeId?: ID | null; appealsOnly?: boolean } = {}) =>
    respond<Conversation[]>(() =>
      db.conversations
        .filter((c) => !filter.status || filter.status.includes(c.status))
        .filter((c) => filter.assigneeId === undefined || c.assigneeId === filter.assigneeId)
        .filter((c) => !filter.appealsOnly || c.appealId !== null)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    ),

  assign: (conversationId: ID, agentId: ID | null) =>
    respond<Conversation>(() => {
      const c = mustFind(db.conversations, conversationId, "Conversation");
      c.assigneeId = agentId;
      c.updatedAt = now();
      return c;
    }),

  /** "Reply" / "Reply & solve". The reply appears in the customer's same chat. */
  sendTeamReply: (conversationId: ID, agentId: ID, text: string, solve = false) =>
    respond<Conversation>(() => {
      const c = mustFind(db.conversations, conversationId, "Conversation");
      addMessage(c, { from: "team", agentId, text });
      c.status = solve ? "solved" : "team_replied";
      emit(c);
      return c;
    }),

  listInternalNotes: (conversationId: ID) =>
    respond<InternalNote[]>(() => db.internalNotes.filter((n) => n.conversationId === conversationId)),

  addInternalNote: (conversationId: ID, agentId: ID, text: string) =>
    respond<InternalNote>(() => {
      const n: InternalNote = { id: newId("n"), conversationId, agentId, text, createdAt: now() };
      db.internalNotes.push(n);
      return n;
    }),

  /** Unblock / Keep block with reason. */
  decideAppeal: (appealId: ID, agentId: ID, decision: { unblock: true } | { unblock: false; reason: string }) =>
    respond<Appeal>(() => {
      const ap = mustFind(db.appeals, appealId, "Appeal");
      ap.status = decision.unblock ? "unblocked" : "kept_blocked";
      ap.decisionReason = decision.unblock ? null : decision.reason;
      ap.decidedBy = agentId;
      ap.decidedAt = now();
      const c = mustFind(db.conversations, ap.conversationId, "Conversation");
      addMessage(c, {
        from: "team", agentId,
        text: decision.unblock ? "Your account is unblocked." : `Your account stays blocked: ${decision.reason}`,
      });
      c.status = "solved";
      emit(c);
      return ap;
    }),

  // --- Dev helpers (fake API only) ---
  dev: {
    setDelay: (ms: number) => { delayMs = ms; },
    failNext: () => { failNext = true; },
    reset: () => { db = fresh(); },
  },
};

/** Customer-facing wording for each status. One place so both views agree. */
export const customerStatusLabel: Record<ConversationStatus, string> = {
  bot_answering: "Chatting with the assistant",
  waiting_for_team: "Waiting for the team",
  team_replied: "The team replied",
  solved: "Solved",
  closed: "Closed",
};

// Expose for quick testing in the browser console during development.
if (import.meta.env.DEV) (window as unknown as { api: typeof api }).api = api;
