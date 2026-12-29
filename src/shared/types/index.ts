/**
 * Shared data shapes: the contract between the customer view and the admin view.
 *
 * Owner: Kelly. The admin view (Bel) depends on these shapes, so agree changes with Bel
 * before merging (CODEOWNERS asks Bel to review).
 * The real backend + chatbot are built by another team. Until we get their API,
 * these shapes describe what our screens need. When their API arrives, map it
 * onto these types in src/shared/api (one place) instead of changing every screen.
 *
 * "TO CONFIRM" = not confirmed by Hung / supervisor yet (see CLAUDE.md open questions).
 */

// ---------- Basics ----------

export type ID = string;
/** ISO 8601 date-time string, e.g. "2026-12-07T09:30:00Z". */
export type ISODate = string;

/** One support center serves every Ecomdy product. */
export interface Product {
  id: ID;
  /** e.g. "White Label", "TikTok Ads agency account" */
  name: string;
}

/**
 * A white-label partner: a business that resells Ecomdy products under its own brand.
 * Their customers never see "Ecomdy".
 */
export interface Partner {
  id: ID;
  /** Partner's brand, shown to their customers. */
  name: string;
  productIds: ID[];
}

/** Where the conversation started (the two confirmed ways in). */
export type Entry = "product_chat" | "website";

// ---------- Customer ----------

/**
 * Customers don't sign in: the bot only asks for an email (no verification).
 * The AI checks whether that email is signed up to any Ecomdy product.
 */
export interface Customer {
  email: string;
  /** true if the email matches an account in any Ecomdy product. */
  knownAccount: boolean;
  /** Products this email is signed up to (empty if unknown). */
  productIds: ID[];
  /**
   * Account ID shown to admins, e.g. "AC-10284". Admin-only.
   * Optional: only known accounts have one (TO CONFIRM where it comes from in the real backend).
   */
  accountId?: string;
}

// ---------- People who answer ----------

/** Staff who answer from the admin view. */
export interface Agent {
  id: ID;
  firstName: string;
  /**
   * TO CONFIRM: do partner admins still answer white-label customers,
   * or only Ecomdy's team? (Bel's admin design has both lanes.)
   */
  team: "ecomdy" | "partner";
  /** Which partner they work for. null for Ecomdy staff. */
  partnerId: ID | null;
  /** Optional (admin Settings, TO CONFIRM with Kelly): work email. */
  email?: string;
  /** Optional (admin Settings, TO CONFIRM): Admin can change Settings; Agent answers requests. */
  role?: "admin" | "agent";
  /** Optional (admin Accounts, TO CONFIRM): "invited" = hasn't signed in yet, "off" = turned off. Neither can be assigned. */
  status?: "active" | "invited" | "off";
  /** Optional (admin Accounts): when they last signed in. Missing = never. */
  lastSignInAt?: string;
}

/**
 * Who is looking at the admin view. Every admin API call takes one, and the fake API
 * only returns what that viewer may see (privacy rule, see canSee in src/shared/api).
 */
export type AdminViewer =
  | { side: "partner"; partnerId: ID; agentId: ID }
  | { side: "ecomdy"; agentId: ID };

// ---------- Conversation (= a support request) ----------

/**
 * Status of a conversation as BOTH views see it.
 * The customer view may show friendlier labels (see customerStatusLabel in api).
 */
export type ConversationStatus =
  | "bot_answering" // bot is handling it
  | "waiting_for_team" // bot couldn't help → team pinged; or the customer replied
  | "team_replied" // a person replied, waiting on the customer
  | "waiting_for_customer" // team asked for more info ("Ask for more info"); the reply-time clock pauses
  | "solved" // marked solved (by customer, bot or team)
  | "closed"; // TO CONFIRM: auto-close after 7 days of "solved"?

/**
 * Which team is handling it right now. Separate from status, and never shown to customers:
 * they just see the same chat.
 * "partner" = the partner's own admins; "ecomdy" = Ecomdy's team (direct customers, or escalated).
 */
export type HandledBy = "partner" | "ecomdy";

/** The latest escalation step. null if it was never escalated. */
export interface Escalation {
  /** "escalated" = partner → Ecomdy. "sent_back" = Ecomdy → partner. */
  state: "escalated" | "sent_back";
  /** Partner's reason when escalating, or Ecomdy's note when sending back. Admin-only. */
  note: string;
  agentId: ID;
  at: ISODate;
}

/** Issue types the customer can pick (chips in A4 / B2). TO CONFIRM final list. */
export type IssueType = "payment" | "ad_account" | "account_blocked" | "general" | "pre_sales";

export interface Conversation {
  id: ID;
  /**
   * Short title for the admin Inbox, e.g. "Card top-up declined". Admin-only, never shown to the customer.
   * Optional: conversations the customer starts don't have one yet (TO CONFIRM: who/what writes it, e.g. the bot's summary).
   * The admin view falls back to the customer's first message.
   */
  title?: string;
  /**
   * Chatbot summary for admins: what the customer wants, in 1–2 lines. Admin-only, never shown to the customer.
   * Optional (TO CONFIRM: written by the bot when it hands over). The admin view falls back to the title + first message.
   */
  summary?: string;
  customer: Customer;
  productId: ID | null; // null when started on the website without a product
  /** The white-label partner this customer belongs to. null = Ecomdy's own customer. */
  partnerId: ID | null;
  handledBy: HandledBy;
  escalation: Escalation | null;
  entry: Entry;
  issueType: IssueType | null;
  status: ConversationStatus;
  /** Who on the team owns it (admin view). null = unassigned. */
  assigneeId: ID | null;
  /** Set when this conversation is an account appeal. */
  appealId: ID | null;
  messages: Message[];
  /**
   * The customer's star rating, asked at the end of the chat (after "That fixed it", or when the team marks it
   * solved). Optional: most chats won't have one. Admin view can show it on the request and in reports.
   */
  rating?: ConversationRating;
  createdAt: ISODate;
  updatedAt: ISODate;
}

/** 1–5 stars ("How helpful was this chat?"), plus an optional comment (offered for 1–3 stars). */
export interface ConversationRating {
  stars: 1 | 2 | 3 | 4 | 5;
  comment: string | null;
  ratedAt: ISODate;
}

// ---------- Messages ----------

export type MessageFrom = "bot" | "customer" | "team";

export interface Message {
  id: ID;
  conversationId: ID;
  from: MessageFrom;
  text: string;
  sentAt: ISODate;
  /**
   * Only for from === "team".
   * TO CONFIRM: is it shown that a person (not the bot) replied, and under what name?
   * Proposed: agent's first name + brand.
   */
  agentId?: ID;
  /** Articles the bot suggests (A5 / B3). */
  articleIds?: ID[];
  /** TO CONFIRM: attachments in chat. */
  attachments?: Attachment[];
}

export interface Attachment {
  id: ID;
  fileName: string;
  /** e.g. "image/png", "application/pdf" */
  mimeType: string;
  sizeBytes: number;
  url: string;
}

/**
 * Admin-only note on a conversation. NEVER sent to the customer view.
 * Kept here because it hangs off Conversation; admin view owns its UI.
 */
export interface InternalNote {
  id: ID;
  conversationId: ID;
  agentId: ID;
  text: string;
  createdAt: ISODate;
}

// ---------- Account block + appeal ----------

/** Who placed the block decides the appeal. TO CONFIRM how the system knows this. */
export type BlockedBy = "partner" | "ecomdy";

export interface AccountBlock {
  id: ID;
  productId: ID;
  /** The partner whose customer this is. null = Ecomdy's own customer. */
  partnerId: ID | null;
  customerEmail: string;
  /** The blocked ad account's ID, e.g. "AC-10820": how a customer who isn't signed in names their block. */
  accountId?: string;
  reason: string;
  blockedBy: BlockedBy;
  /**
   * The staff member who placed the block (admin-only, e.g. "Blocked by Mai").
   * Optional: TO CONFIRM whether the real backend records it.
   */
  blockedByAgentId?: ID;
  blockedAt: ISODate;
  /** Last day to appeal. TO CONFIRM Ecomdy's deadline (unknown). */
  appealDeadline: ISODate | null;
}

export type AppealStatus = "sent" | "in_review" | "unblocked" | "kept_blocked";

/**
 * What the appeal form learns from an account ID. Anyone can type an ID, so it never carries the block's details
 * (reason, who placed it), and "not_found" is the same for a wrong ID and an account without a block.
 */
export type BlockLookup = { result: "ok"; blockId: ID } | { result: "not_found" } | { result: "already_appealed" };

export interface Appeal {
  id: ID;
  blockId: ID;
  conversationId: ID;
  /** Customer's explanation (C3). */
  explanation: string;
  proof: Attachment[];
  /** Optional: where the customer also wants the decision sent (typed in the appeal form, not verified). */
  contactEmail?: string;
  status: AppealStatus;
  /** Required when status === "kept_blocked"; shown to the customer (C5). */
  decisionReason: string | null;
  decidedBy: ID | null; // agentId
  sentAt: ISODate;
  decidedAt: ISODate | null;
}

// ---------- Help articles (Instant answers) ----------

/**
 * A help topic on the website ("Help by service", D1/D2), e.g. "Top-up & payments".
 * Not the same as a Product: one product has several help topics.
 */
export interface HelpService {
  id: ID;
  /** Used in the URL: /help/services/:slug */
  slug: string;
  name: string;
  description: string;
  /**
   * "help" = shown in the Help by service grid.
   * "new_customer" = the "New to Ecomdy?" pre-sales articles (what we do, which service, pricing).
   */
  group: "help" | "new_customer";
}

export interface Article {
  id: ID;
  /** Used in the URL: /help/articles/:slug */
  slug: string;
  /** Written as the customer's question, e.g. "How long does a top-up take?" */
  title: string;
  /** First line of the article: the answer in one sentence. */
  summary: string;
  /** Markdown body (## headings, lists, **bold**). */
  body: string;
  serviceId: ID;
  updatedAt: ISODate;
  /** What the last change was, shown in "Recently updated" on Help home. Optional: older articles have none.
   *  TO CONFIRM: who writes the note (support team when editing the article?) and when "new" turns into "updated". */
  change?: ArticleChange;
}

/** The last change to an article: a brand-new guide, or an update with a one-line note of what changed. */
export interface ArticleChange {
  kind: "new" | "updated";
  /** One short sentence that fits one line (~45 characters), e.g. "Bank transfers now arrive within 2 hours." */
  note: string;
}

/** "Did this answer your question?" on an article (D3). Feeds the admin "Most asked" list. */
export interface ArticleFeedback {
  articleId: ID;
  helpful: boolean;
  sentAt: ISODate;
}

// ---------- Admin answer library ----------

/** Who can use a saved reply / bot answer: one partner's team, or Ecomdy's team. */
export type LibraryScope = { side: "partner"; partnerId: ID } | { side: "ecomdy" };

/** Saved reply: a ready-made answer admins insert when replying. Admins only; customers never see it. */
export interface SavedReply {
  id: ID;
  scope: LibraryScope;
  title: string;
  body: string;
  issueType: IssueType | null;
  updatedAt: ISODate;
}

/**
 * Chatbot answer: what the bot says when a customer's question matches.
 * Separate from help articles (an answer can link to articles).
 */
export interface BotAnswer {
  id: ID;
  scope: LibraryScope;
  /** Main question in the customer's words. */
  question: string;
  /** Other ways customers ask the same thing. */
  alsoMatches: string[];
  answer: string;
  /** Articles the bot shows under its answer. */
  articleIds: ID[];
  issueType: IssueType | null;
  /** Off = the bot stops using it, without deleting it. */
  active: boolean;
  timesUsed: number;
  updatedAt: ISODate;
  /** Optional (admin only, TO CONFIRM with Kelly): the product it's about; empty = all products. */
  productId?: ID | null;
  /** Optional (admin only, TO CONFIRM): the request it was written from ("From request #c-1"). */
  fromConversationId?: ID | null;
  /** Optional (admin only, TO CONFIRM): last time the bot used it, for "Not used lately" (30+ days). */
  lastUsedAt?: ISODate | null;
  /**
   * Only for Ecomdy answers. true = a technical answer: a product fact every partner sees read-only
   * ("From the dev team"). Otherwise it's Ecomdy's own chatbot answer, which partners never see.
   */
  technical?: boolean;
}

/** Most asked: a question customers keep asking, so admins can add an answer to the library. */
export interface MostAskedItem {
  id: ID;
  /** Whose customers asked it. Partners only see their own. */
  scope: LibraryScope;
  /** A representative wording of the question. */
  question: string;
  issueType: IssueType | null;
  productId: ID | null;
  timesAsked: number;
  /** Optional (admin only, TO CONFIRM with Kelly): how many of those were in the last 7 days. */
  timesThisWeek?: number;
  lastAskedAt: ISODate;
  /** Whether the bot already has an answer for it, and which one. */
  botAnswerId: ID | null;
}

/**
 * Reply-time target: how fast the first reply from a person should come, per issue type.
 * Proposed defaults (CLAUDE.md, TO CONFIRM): payment 4 business hours, others 1 business day,
 * appeals 3 business days. Each partner sets its own in Settings → Reply time limits.
 */
export interface ReplyTimeTarget {
  scope: LibraryScope;
  issueType: IssueType;
  /** Business hours (1 business day = 8). */
  businessHours: number;
}

/** Where a conversation stands against its reply-time target (for Inbox badges). */
export interface ReplyDue {
  /** null when no reply is owed (solved, waiting for the customer, or bot still answering). */
  dueAt: ISODate | null;
  overdue: boolean;
}
