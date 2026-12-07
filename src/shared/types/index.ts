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
}

// ---------- People who answer ----------

/** Staff who answer from the admin view. */
export interface Agent {
  id: ID;
  firstName: string;
  /**
   * TO CONFIRM: do partner admins still answer white-label customers,
   * or only Ecomdy's team?
   */
  team: "ecomdy" | "partner";
}

// ---------- Conversation (= a support request) ----------

/**
 * Status of a conversation as BOTH views see it.
 * The customer view may show friendlier labels (see customerStatusLabel in api).
 */
export type ConversationStatus =
  | "bot_answering" // bot is handling it
  | "waiting_for_team" // bot couldn't help → team pinged
  | "team_replied" // a person replied, waiting on the customer
  | "solved" // marked solved (by customer, bot or team)
  | "closed"; // TO CONFIRM: auto-close after 7 days of "solved"?

/** Issue types the customer can pick (chips in A4 / B2). TO CONFIRM final list. */
export type IssueType = "payment" | "ad_account" | "account_blocked" | "general" | "pre_sales";

export interface Conversation {
  id: ID;
  customer: Customer;
  productId: ID | null; // null when started on the website without a product
  entry: Entry;
  issueType: IssueType | null;
  status: ConversationStatus;
  /** Who on the team owns it (admin view). null = unassigned. */
  assigneeId: ID | null;
  /** Set when this conversation is an account appeal. */
  appealId: ID | null;
  messages: Message[];
  createdAt: ISODate;
  updatedAt: ISODate;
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
  customerEmail: string;
  reason: string;
  blockedBy: BlockedBy;
  blockedAt: ISODate;
  /** Last day to appeal. TO CONFIRM Ecomdy's deadline (unknown). */
  appealDeadline: ISODate | null;
}

export type AppealStatus = "sent" | "in_review" | "unblocked" | "kept_blocked";

export interface Appeal {
  id: ID;
  blockId: ID;
  conversationId: ID;
  /** Customer's explanation (C3). */
  explanation: string;
  proof: Attachment[];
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
}

/** "Did this answer your question?" on an article (D3). Feeds the admin "Most asked" list. */
export interface ArticleFeedback {
  articleId: ID;
  helpful: boolean;
  sentAt: ISODate;
}
