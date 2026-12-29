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
  AccountBlock, AdminViewer, Agent, Appeal, Article, ArticleFeedback, Attachment, BlockLookup, BotAnswer, Conversation, ConversationRating,
  ConversationStatus, Customer, HandledBy, HelpService, ID, InternalNote, IssueType, LibraryScope,
  Message, MostAskedItem, Partner, Product, ReplyDue, ReplyTimeTarget, SavedReply,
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
  partners: clone(seed.partners),
  savedReplies: clone(seed.savedReplies),
  botAnswers: clone(seed.botAnswers),
  mostAsked: clone(seed.mostAsked),
  replyTimeTargets: clone(seed.replyTimeTargets),
});
let db = fresh();

/** Thrown when something doesn't exist (e.g. an article was removed). Screens show "moved" states for this. */
export class NotFoundError extends Error {}

/** Thrown when the viewer can see something but isn't allowed to do this to it (e.g. reply to a conversation the other team is handling). */
export class NotAllowedError extends Error {}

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
/** Customers say "suspended" or "banned"; our articles say "blocked". "Banned" alone can be about products, so only with "account". */
const sayBlocked = (q: string) => {
  const t = q.toLowerCase();
  const said = /\bsuspen(d|ded|sion)\b/.test(t) || (/\baccounts?\b/.test(t) && /\b(banned|disabled|restricted|locked)\b/.test(t));
  return said ? `${t.replace(/\b(suspended|suspend|suspension|banned|disabled|restricted|locked)\b/g, "")} blocked` : q;
};
const words = (t: string) => t.toLowerCase().match(/[a-z0-9-]+/g)?.filter((w) => w.length > 1 && !STOP.has(w)) ?? [];

function searchLocal(query: string, serviceId?: ID): Article[] {
  const q = words(sayBlocked(query));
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

  /** partnerId: the white-label partner whose product/domain the chat is on. null/omitted = Ecomdy's own. */
  startConversation: (input: { customer: Customer; productId: ID | null; partnerId?: ID | null; entry: Conversation["entry"]; issueType: IssueType | null; text: string }) =>
    respond<Conversation>(() => {
      const partnerId = input.partnerId ?? null;
      const c: Conversation = {
        id: newId("c"), customer: input.customer, productId: input.productId, entry: input.entry,
        partnerId, handledBy: partnerId ? "partner" : "ecomdy", escalation: null,
        issueType: input.issueType, status: "bot_answering", assigneeId: null, appealId: null,
        messages: [], createdAt: now(), updatedAt: now(),
      };
      addMessage(c, { from: "customer", text: input.text });
      db.conversations.push(c);
      return c;
    }),

  sendCustomerMessage: (conversationId: ID, text: string, attachments?: Attachment[]) =>
    respond<Conversation>(() => {
      const c = mustFind(db.conversations, conversationId, "Conversation");
      addMessage(c, attachments?.length ? { from: "customer", text, attachments } : { from: "customer", text });
      // A customer reply puts it back in the team's queue (unless the bot is still handling it).
      if (c.status !== "bot_answering") c.status = "waiting_for_team";
      emit(c);
      return c;
    }),

  /** The customer gave their email after the conversation started, so the team can reply by email too. */
  setConversationCustomer: (conversationId: ID, customer: Customer) =>
    respond<Conversation>(() => {
      const c = mustFind(db.conversations, conversationId, "Conversation");
      c.customer = customer;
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

  /** End-of-chat rating: "How helpful was this chat?" (1–5 stars, optional comment). Rating again replaces it. */
  rateConversation: (conversationId: ID, stars: ConversationRating["stars"], comment: string | null) =>
    respond<Conversation>(() => {
      const c = mustFind(db.conversations, conversationId, "Conversation");
      c.rating = { stars, comment: comment?.trim() || null, ratedAt: now() };
      c.updatedAt = now();
      emit(c);
      return c;
    }),

  /** C1: the block notice for this customer + product, if any. */
  getBlock: (customerEmail: string, productId: ID) =>
    respond<AccountBlock | null>(
      () => db.blocks.find((b) => b.customerEmail === customerEmail && b.productId === productId) ?? null,
    ),

  /** Appeal form: is there a block on this account ID that can be appealed? Says nothing about the block itself. */
  findBlockToAppeal: (accountId: string) =>
    respond<BlockLookup>(() => {
      const id = accountId.trim().toUpperCase();
      const block = db.blocks.find((b) => b.accountId === id);
      if (!block) return { result: "not_found" };
      if (db.appeals.some((a) => a.blockId === block.id)) return { result: "already_appealed" };
      return { result: "ok", blockId: block.id };
    }),

  /** C3 → C4: send an appeal (one per block). Creates the conversation that carries it. */
  submitAppeal: (input: { blockId: ID; explanation: string; proof: Appeal["proof"]; contactEmail?: string; entry?: Conversation["entry"] }) =>
    respond<Appeal>(() => {
      const block = mustFind(db.blocks, input.blockId, "Block");
      if (db.appeals.some((a) => a.blockId === block.id)) throw new NotAllowedError("This block has already been appealed.");
      // Whoever placed the block decides the appeal.
      const handledBy: HandledBy = block.blockedBy === "partner" && block.partnerId ? "partner" : "ecomdy";
      const c: Conversation = {
        id: newId("c"), customer: { email: block.customerEmail, knownAccount: true, productIds: [block.productId], ...(block.accountId ? { accountId: block.accountId } : {}) },
        productId: block.productId, partnerId: block.partnerId, handledBy, escalation: null,
        entry: input.entry ?? "product_chat", issueType: "account_blocked",
        status: "waiting_for_team", assigneeId: null, appealId: null, messages: [], createdAt: now(), updatedAt: now(),
      };
      const appeal: Appeal = {
        id: newId("ap"), blockId: block.id, conversationId: c.id, explanation: input.explanation,
        proof: input.proof, ...(input.contactEmail ? { contactEmail: input.contactEmail } : {}), status: "sent", decisionReason: null, decidedBy: null, sentAt: now(), decidedAt: null,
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
  // Every admin function takes the viewer first. The privacy rule (canSee) decides what comes back:
  //   partner admins: only their own partner's customers;
  //   Ecomdy: its own customers + partner conversations escalated to it (+ appeals of blocks Ecomdy placed).
  // Acting (reply, assign, ask for info, decide) also needs the conversation to be handled by the viewer's team.

  listPartners: () => respond<Partner[]>(() => db.partners),

  /** Team members the viewer can assign to (their own team only). */
  listTeam: (viewer: AdminViewer) =>
    respond<Agent[]>(() =>
      db.agents.filter((a) => (viewer.side === "ecomdy" ? a.team === "ecomdy" : a.partnerId === viewer.partnerId)),
    ),

  /**
   * Inbox list. Filters (all optional):
   *   status, assigneeId (null = unassigned), productId, partnerId (Ecomdy view only),
   *   handledBy ("partner" | "ecomdy"), escalated (true = escalated to Ecomdy right now), appealsOnly.
   * Newest activity first.
   */
  listConversations: (
    viewer: AdminViewer,
    filter: {
      status?: ConversationStatus[]; assigneeId?: ID | null; productId?: ID; partnerId?: ID;
      handledBy?: HandledBy; escalated?: boolean; appealsOnly?: boolean;
    } = {},
  ) =>
    respond<Conversation[]>(() =>
      db.conversations
        .filter((c) => canSee(viewer, c))
        .filter((c) => !filter.status || filter.status.includes(c.status))
        .filter((c) => filter.assigneeId === undefined || c.assigneeId === filter.assigneeId)
        .filter((c) => !filter.productId || c.productId === filter.productId)
        .filter((c) => !filter.partnerId || c.partnerId === filter.partnerId)
        .filter((c) => !filter.handledBy || c.handledBy === filter.handledBy)
        .filter((c) => filter.escalated === undefined || (c.escalation?.state === "escalated" && c.handledBy === "ecomdy") === filter.escalated)
        .filter((c) => !filter.appealsOnly || c.appealId !== null)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    ),

  /** Request detail. Throws NotFoundError if the viewer may not see it (we don't reveal it exists). */
  getConversationForAdmin: (viewer: AdminViewer, id: ID) => respond<Conversation>(() => visible(viewer, id)),

  /** Accounts (Ecomdy admins): create an Ecomdy (role) or partner (partnerId, no role) account; Invited until the first sign-in. */
  createAgent: (input: { firstName: string; email: string; partnerId: ID | null; role?: "admin" | "agent" }) =>
    respond<Agent>(() => {
      const a: Agent = { id: newId("a"), team: input.partnerId ? "partner" : "ecomdy", status: "invited", ...input };
      db.agents.push(a);
      return a;
    }),
  /** Accounts (Ecomdy admins): a new partner company. It has no products yet. */
  createPartner: (input: { name: string }) =>
    respond<Partner>(() => {
      const p: Partner = { id: newId("pt"), name: input.name, productIds: [] };
      db.partners.push(p);
      return p;
    }),
  updateAgent: (id: ID, patch: Partial<Pick<Agent, "firstName" | "role" | "status" | "lastSignInAt">>) =>
    respond<Agent>(() => Object.assign(mustFind(db.agents, id, "Account"), patch)),

  assign: (viewer: AdminViewer, conversationId: ID, agentId: ID | null) =>
    respond<Conversation>(() => {
      const c = actable(viewer, conversationId);
      if (agentId) {
        const a = mustFind(db.agents, agentId, "Agent");
        const sameTeam = viewer.side === "ecomdy" ? a.team === "ecomdy" : a.partnerId === viewer.partnerId;
        if (!sameTeam) throw new NotAllowedError("You can only assign people on your own team.");
      }
      c.assigneeId = agentId;
      c.updatedAt = now();
      return c;
    }),

  /** "Reply" / "Reply & solve". The reply appears in the customer's same chat. */
  sendTeamReply: (viewer: AdminViewer, conversationId: ID, text: string, solve = false) =>
    respond<Conversation>(() => {
      const c = actable(viewer, conversationId);
      addMessage(c, { from: "team", agentId: viewer.agentId, text });
      c.status = solve ? "solved" : "team_replied";
      emit(c);
      return c;
    }),

  /** "Ask for more info": sends the question to the customer and sets Waiting for customer (reply-time clock pauses). */
  askForMoreInfo: (viewer: AdminViewer, conversationId: ID, question: string) =>
    respond<Conversation>(() => {
      const c = actable(viewer, conversationId);
      addMessage(c, { from: "team", agentId: viewer.agentId, text: question });
      c.status = "waiting_for_customer";
      emit(c);
      return c;
    }),

  /** Partner → Ecomdy. Ecomdy can then see and act on it; the partner can still see it (read-only). */
  escalateToEcomdy: (viewer: AdminViewer, conversationId: ID, reason: string) =>
    respond<Conversation>(() => {
      if (viewer.side !== "partner") throw new NotAllowedError("Only a partner can escalate to Ecomdy.");
      const c = actable(viewer, conversationId);
      if (!reason.trim()) throw new NotAllowedError("Add a reason so Ecomdy knows what to check.");
      c.handledBy = "ecomdy";
      c.escalation = { state: "escalated", note: reason.trim(), agentId: viewer.agentId, at: now() };
      c.assigneeId = null;
      if (c.status === "team_replied" || c.status === "waiting_for_customer") c.status = "waiting_for_team";
      c.updatedAt = now();
      return c;
    }),

  /** Ecomdy → partner, with a note. Ecomdy stops seeing it (privacy rule). */
  sendBackToPartner: (viewer: AdminViewer, conversationId: ID, note: string) =>
    respond<Conversation>(() => {
      if (viewer.side !== "ecomdy") throw new NotAllowedError("Only Ecomdy can send a conversation back.");
      const c = actable(viewer, conversationId);
      if (!c.partnerId) throw new NotAllowedError("This is Ecomdy's own customer; there's no partner to send it to.");
      if (!note.trim()) throw new NotAllowedError("Add a note so the partner knows what to do next.");
      c.handledBy = "partner";
      c.escalation = { state: "sent_back", note: note.trim(), agentId: viewer.agentId, at: now() };
      c.assigneeId = null;
      c.updatedAt = now();
      return c;
    }),

  /** Internal notes: admin-only, never shown to the customer. TO CONFIRM whether partner and Ecomdy see each other's notes. */
  listInternalNotes: (viewer: AdminViewer, conversationId: ID) =>
    respond<InternalNote[]>(() => {
      visible(viewer, conversationId);
      return db.internalNotes.filter((n) => n.conversationId === conversationId);
    }),

  addInternalNote: (viewer: AdminViewer, conversationId: ID, text: string) =>
    respond<InternalNote>(() => {
      visible(viewer, conversationId);
      const n: InternalNote = { id: newId("n"), conversationId, agentId: viewer.agentId, text, createdAt: now() };
      db.internalNotes.push(n);
      return n;
    }),

  /** The block behind an appeal (reason, who placed it, deadline). */
  getBlockForAppeal: (viewer: AdminViewer, appealId: ID) =>
    respond<AccountBlock>(() => {
      const ap = mustFind(db.appeals, appealId, "Appeal");
      visible(viewer, ap.conversationId);
      return mustFind(db.blocks, ap.blockId, "Block");
    }),

  /**
   * Unblock / Keep block with reason. Only the side that placed the block can decide, or Ecomdy once the appeal was escalated to it.
   * Unblock can carry an optional note for the customer: sent after "Your account is unblocked." in the same message.
   */
  decideAppeal: (viewer: AdminViewer, appealId: ID, decision: { unblock: true; note?: string } | { unblock: false; reason: string }) =>
    respond<Appeal>(() => {
      const ap = mustFind(db.appeals, appealId, "Appeal");
      const c = actable(viewer, ap.conversationId);
      const block = mustFind(db.blocks, ap.blockId, "Block");
      if (block.blockedBy !== viewer.side && c.escalation?.state !== "escalated") throw new NotAllowedError("Only the team that placed the block can decide the appeal.");
      if (!decision.unblock && !decision.reason.trim()) throw new NotAllowedError("Add the reason the block stays, so the customer knows why.");
      ap.status = decision.unblock ? "unblocked" : "kept_blocked";
      ap.decisionReason = decision.unblock ? null : decision.reason;
      ap.decidedBy = viewer.agentId;
      ap.decidedAt = now();
      addMessage(c, {
        from: "team", agentId: viewer.agentId,
        text: decision.unblock
          ? `Your account is unblocked.${decision.note?.trim() ? `\n\n${decision.note.trim()}` : ""}`
          : `Your account stays blocked: ${decision.reason}`,
      });
      c.status = "solved";
      emit(c);
      return ap;
    }),

  // --- Admin: answer library ---

  /** Saved replies for the viewer's team (admins only, inserted into replies). */
  listSavedReplies: (viewer: AdminViewer) =>
    respond<SavedReply[]>(() => db.savedReplies.filter((r) => sameScope(viewer, r.scope))),
  createSavedReply: (viewer: AdminViewer, input: Pick<SavedReply, "title" | "body" | "issueType">) =>
    respond<SavedReply>(() => {
      requireText(input.title, "Give the saved reply a title.");
      requireText(input.body, "Write the reply text.");
      const r: SavedReply = { id: newId("sr"), scope: scopeOf(viewer), ...input, updatedAt: now() };
      db.savedReplies.push(r);
      return r;
    }),
  updateSavedReply: (viewer: AdminViewer, id: ID, patch: Partial<Pick<SavedReply, "title" | "body" | "issueType">>) =>
    respond<SavedReply>(() => {
      const r = ownLibraryItem(viewer, db.savedReplies, id, "Saved reply");
      Object.assign(r, patch, { updatedAt: now() });
      return r;
    }),
  deleteSavedReply: (viewer: AdminViewer, id: ID) =>
    respond<void>(() => {
      ownLibraryItem(viewer, db.savedReplies, id, "Saved reply");
      db.savedReplies = db.savedReplies.filter((r) => r.id !== id);
    }),

  /**
   * Chatbot answers (separate from help articles). Partners see their own + Ecomdy's technical answers
   * that are turned on (read only). Ecomdy's own chatbot answers stay Ecomdy's. Ecomdy sees and edits only Ecomdy's.
   */
  listBotAnswers: (viewer: AdminViewer) =>
    respond<BotAnswer[]>(() => db.botAnswers.filter((b) => sameScope(viewer, b.scope) || (b.scope.side === "ecomdy" && b.technical === true && b.active))),
  /** fromMostAskedId: links the new answer to a Most asked item, so it stops showing as a gap. */
  createBotAnswer: (
    viewer: AdminViewer,
    input: Pick<BotAnswer, "question" | "alsoMatches" | "answer" | "articleIds" | "issueType"> & { fromMostAskedId?: ID },
  ) =>
    respond<BotAnswer>(() => {
      requireText(input.question, "Add the question customers ask.");
      requireText(input.answer, "Write the answer.");
      const { fromMostAskedId, ...fields } = input;
      const b: BotAnswer = { id: newId("ba"), scope: scopeOf(viewer), ...fields, active: true, timesUsed: 0, updatedAt: now() };
      db.botAnswers.push(b);
      if (fromMostAskedId) {
        const m = db.mostAsked.find((x) => x.id === fromMostAskedId && sameScope(viewer, x.scope));
        if (m) m.botAnswerId = b.id;
      }
      return b;
    }),
  updateBotAnswer: (viewer: AdminViewer, id: ID, patch: Partial<Pick<BotAnswer, "question" | "alsoMatches" | "answer" | "articleIds" | "issueType" | "active">>) =>
    respond<BotAnswer>(() => {
      const b = ownLibraryItem(viewer, db.botAnswers, id, "Bot answer");
      Object.assign(b, patch, { updatedAt: now() });
      return b;
    }),
  deleteBotAnswer: (viewer: AdminViewer, id: ID) =>
    respond<void>(() => {
      ownLibraryItem(viewer, db.botAnswers, id, "Bot answer");
      db.botAnswers = db.botAnswers.filter((b) => b.id !== id);
      db.mostAsked.forEach((m) => { if (m.botAnswerId === id) m.botAnswerId = null; });
    }),

  /** Most asked questions from the viewer's own customers, most asked first. unansweredOnly = gaps to fill. */
  listMostAsked: (viewer: AdminViewer, filter: { productId?: ID; unansweredOnly?: boolean } = {}) =>
    respond<MostAskedItem[]>(() =>
      db.mostAsked
        .filter((m) => sameScope(viewer, m.scope))
        .filter((m) => !filter.productId || m.productId === filter.productId)
        .filter((m) => !filter.unansweredOnly || m.botAnswerId === null)
        .sort((a, b) => b.timesAsked - a.timesAsked),
    ),

  // --- Admin: reply-time targets (Settings → Reply time limits) ---

  listReplyTimeTargets: (viewer: AdminViewer) =>
    respond<ReplyTimeTarget[]>(() => db.replyTimeTargets.filter((t) => sameScope(viewer, t.scope))),
  updateReplyTimeTarget: (viewer: AdminViewer, issueType: IssueType, businessHours: number) =>
    respond<ReplyTimeTarget>(() => {
      if (!(businessHours > 0)) throw new NotAllowedError("Enter a number of hours above 0.");
      const t = db.replyTimeTargets.find((x) => sameScope(viewer, x.scope) && x.issueType === issueType);
      if (!t) throw new NotFoundError("Reply-time target not found");
      t.businessHours = businessHours;
      return t;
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
  waiting_for_customer: "Waiting for your reply",
  solved: "Solved",
  closed: "Closed",
};


// ---------- Admin privacy rule + helpers ----------

/** Can this viewer see this conversation at all? */
export function canSee(viewer: AdminViewer, c: Conversation): boolean {
  if (viewer.side === "partner") return c.partnerId === viewer.partnerId;
  // Ecomdy: its own customers, or partner conversations it is handling (escalated, or appeals of blocks Ecomdy placed).
  // TO CONFIRM with Hung: Bel's privacy rule says Ecomdy only sees escalated partner conversations.
  return c.partnerId === null || c.handledBy === "ecomdy";
}

/** Can this viewer act on it (reply, assign, ask for info, decide)? Only the team handling it. */
export function canAct(viewer: AdminViewer, c: Conversation): boolean {
  return canSee(viewer, c) && c.handledBy === viewer.side;
}

function visible(viewer: AdminViewer, id: ID): Conversation {
  const c = mustFind(db.conversations, id, "Conversation");
  if (!canSee(viewer, c)) throw new NotFoundError("Conversation not found");
  return c;
}

function actable(viewer: AdminViewer, id: ID): Conversation {
  const c = visible(viewer, id);
  if (!canAct(viewer, c)) {
    throw new NotAllowedError(
      c.handledBy === "ecomdy" ? "Ecomdy is handling this conversation now." : "The partner is handling this conversation now.",
    );
  }
  return c;
}

function scopeOf(viewer: AdminViewer): LibraryScope {
  return viewer.side === "ecomdy" ? { side: "ecomdy" } : { side: "partner", partnerId: viewer.partnerId };
}

function sameScope(viewer: AdminViewer, scope: LibraryScope): boolean {
  return viewer.side === "ecomdy" ? scope.side === "ecomdy" : scope.side === "partner" && scope.partnerId === viewer.partnerId;
}

function ownLibraryItem<T extends { id: ID; scope: LibraryScope }>(viewer: AdminViewer, list: T[], id: ID, what: string): T {
  const item = list.find((x) => x.id === id);
  if (!item || !(sameScope(viewer, item.scope) || item.scope.side === "ecomdy")) throw new NotFoundError(`${what} not found`);
  if (!sameScope(viewer, item.scope)) throw new NotAllowedError(`This ${what.toLowerCase()} belongs to Ecomdy, so you can't change it.`);
  return item;
}

function requireText(v: string, message: string) {
  if (!v.trim()) throw new NotAllowedError(message);
}

// ---------- Reply-time due (for Inbox badges) ----------

/** Working hours used for the reply-time clock. TO CONFIRM: Mon–Fri 9:00–17:00, Vietnam time (UTC+7). */
const WORK = { startHour: 9, endHour: 17, utcOffsetHours: 7 };

/** Adds business hours to a time, skipping nights and weekends. */
export function addBusinessHours(fromISO: ISODateLike, hours: number): Date {
  const shift = WORK.utcOffsetHours * 3600_000;
  let t = new Date(new Date(fromISO).getTime() + shift); // work in "local" time via UTC fields
  let left = hours * 60;
  const startOfWork = (d: Date) => { const x = new Date(d); x.setUTCHours(WORK.startHour, 0, 0, 0); return x; };
  const endOfWork = (d: Date) => { const x = new Date(d); x.setUTCHours(WORK.endHour, 0, 0, 0); return x; };
  const isWeekend = (d: Date) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
  const nextMorning = (d: Date) => startOfWork(new Date(d.getTime() + 86400_000));
  while (left > 0) {
    if (isWeekend(t) || t >= endOfWork(t)) { t = nextMorning(t); continue; }
    if (t < startOfWork(t)) t = startOfWork(t);
    const available = (endOfWork(t).getTime() - t.getTime()) / 60000;
    const used = Math.min(available, left);
    t = new Date(t.getTime() + used * 60000);
    left -= used;
  }
  return new Date(t.getTime() - shift);
}
type ISODateLike = string | Date;

/**
 * When the next reply from a person is due, using the viewer's targets.
 * The clock starts at the customer's latest message (or the escalation time, if escalated later).
 * No reply is owed while the bot is answering, after "Ask for more info", or once solved.
 */
export function replyDue(c: Conversation, targets: ReplyTimeTarget[], nowDate: Date = new Date()): ReplyDue {
  if (c.status !== "waiting_for_team") return { dueAt: null, overdue: false };
  const target = targets.find((t) => t.issueType === (c.issueType ?? "general"));
  if (!target) return { dueAt: null, overdue: false };
  const lastCustomer = [...c.messages].reverse().find((m) => m.from === "customer")?.sentAt ?? c.createdAt;
  const escalatedAt = c.escalation?.state === "escalated" ? c.escalation.at : null;
  const start = escalatedAt && escalatedAt > lastCustomer ? escalatedAt : lastCustomer;
  const due = addBusinessHours(start, target.businessHours);
  return { dueAt: due.toISOString(), overdue: due.getTime() < nowDate.getTime() };
}

/** Admin-facing wording for each status. */
export const adminStatusLabel: Record<ConversationStatus, string> = {
  bot_answering: "Bot answering",
  waiting_for_team: "Needs reply",
  team_replied: "Replied",
  waiting_for_customer: "Waiting for customer",
  solved: "Solved",
  closed: "Closed",
};

// Expose for quick testing in the browser console during development.
if (import.meta.env?.DEV) (window as unknown as { api: typeof api }).api = api;
