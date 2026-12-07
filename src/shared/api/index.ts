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
  AccountBlock, Agent, Appeal, Article, Conversation, ConversationStatus,
  Customer, ID, InternalNote, IssueType, Message, Product,
} from "../types";

// ---------- In-memory store (copied so reset() works) ----------

const clone = <T,>(v: T): T => structuredClone(v);
let db = {
  products: clone(seed.products),
  agents: clone(seed.agents),
  articles: clone(seed.articles),
  conversations: clone(seed.conversations),
  blocks: clone(seed.blocks),
  appeals: clone(seed.appeals),
  internalNotes: clone(seed.internalNotes),
};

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
  if (!item) throw new Error(`${what} not found`);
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

  // --- Help articles (customer website + bot answers) ---
  listArticles: (productId?: ID | null) =>
    respond<Article[]>(() =>
      productId === undefined ? db.articles : db.articles.filter((a) => a.productId === productId),
    ),
  getArticle: (slug: string) =>
    respond<Article>(() => {
      const a = db.articles.find((x) => x.slug === slug);
      if (!a) throw new Error("Article not found");
      return a;
    }),
  searchArticles: (query: string) =>
    respond<Article[]>(() => {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      return db.articles.filter((a) => `${a.title} ${a.summary}`.toLowerCase().includes(q));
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
    reset: () => {
      db = {
        products: clone(seed.products), agents: clone(seed.agents), articles: clone(seed.articles),
        conversations: clone(seed.conversations), blocks: clone(seed.blocks),
        appeals: clone(seed.appeals), internalNotes: clone(seed.internalNotes),
      };
    },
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
