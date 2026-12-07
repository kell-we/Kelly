/**
 * Fake data so both views can be built with no backend.
 * Covers every status so empty / loading / error / success screens can be tested.
 * Emails use example.com (reserved for examples).
 */
import type {
  ID, AccountBlock, Agent, Appeal, Article, Conversation, HelpService, InternalNote, Product,
} from "../types";

export const products: Product[] = [
  { id: "p-wl", name: "White Label" },
  { id: "p-tta", name: "TikTok Ads agency account" },
];

export const agents: Agent[] = [
  { id: "a-linh", firstName: "Linh", team: "ecomdy" },
  { id: "a-minh", firstName: "Minh", team: "ecomdy" },
];

export const helpServices: HelpService[] = [
  { id: "s-ads", slug: "ad-accounts", name: "Ad accounts", description: "Create, share and manage TikTok ad accounts.", group: "help" },
  { id: "s-pay", slug: "top-up-and-payments", name: "Top-up & payments", description: "Adding money to ad accounts, checking a top-up and invoices.", group: "help" },
  { id: "s-block", slug: "blocks-and-appeals", name: "Blocks & appeals", description: "Why an account is blocked and how to appeal.", group: "help" },
  { id: "s-policy", slug: "tiktok-ads-and-policy", name: "TikTok ads & policy", description: "Ad rules, reviews and rejected ads.", group: "help" },
  // Pre-sales ("New to Ecomdy?" on D1). Not shown in the services grid.
  { id: "s-new", slug: "new-to-ecomdy", name: "New to Ecomdy", description: "What we do, which service to start with, and how pricing works.", group: "new_customer" },
];

const para = "This is placeholder text for the wireframe. The real article will explain each step in plain words, with one idea per paragraph so it is easy to scan on a phone.";

export const articles: Article[] = [
  // --- Top-up & payments ---
  {
    id: "art-1", slug: "how-long-does-a-top-up-take", serviceId: "s-pay",
    title: "How long does a top-up take?",
    summary: "Card top-ups show straight away. Bank transfers usually take up to 2 hours on working days.",
    body: `${para}\n\n## If your top-up is late\n\n1. Open **Balance → History**.\n2. Look for a pending top-up.\n3. If it's been more than 1 working day, chat with us and attach your receipt.\n\n${para}`,
    updatedAt: "2026-12-01T08:00:00Z",
  },
  { id: "art-4", slug: "my-top-up-is-missing", serviceId: "s-pay", title: "My top-up is missing", summary: "What to check first, and what to send us if it still isn't there.", body: `${para}\n\n## What to check\n\n- The amount and reference on your receipt\n- Whether the payment left your bank\n\n${para}`, updatedAt: "2026-11-28T08:00:00Z" },
  { id: "art-5", slug: "top-up-by-bank-transfer", serviceId: "s-pay", title: "Top-up by bank transfer", summary: "Steps and cut-off times for bank transfers.", body: `${para}\n\n${para}`, updatedAt: "2026-11-25T08:00:00Z" },
  { id: "art-6", slug: "top-up-by-card", serviceId: "s-pay", title: "Top-up by card", summary: "Which cards work and how fast the money shows.", body: `${para}\n\n${para}`, updatedAt: "2026-11-25T08:00:00Z" },
  { id: "art-7", slug: "download-an-invoice", serviceId: "s-pay", title: "Download an invoice", summary: "Where to find invoices for every top-up.", body: `${para}`, updatedAt: "2026-11-20T08:00:00Z" },
  { id: "art-8", slug: "refunds-and-failed-payments", serviceId: "s-pay", title: "Refunds and failed payments", summary: "What happens to money from a failed or refunded payment.", body: `${para}\n\n${para}`, updatedAt: "2026-11-20T08:00:00Z" },

  // --- Ad accounts ---
  {
    id: "art-2", slug: "why-is-my-ad-account-under-review", serviceId: "s-ads",
    title: "Why is my ad account under review?",
    summary: "New ad accounts are reviewed before they can spend. Reviews usually finish within 24 hours.",
    body: `${para}\n\n## While you wait\n\nYou'll get a message in chat when the review is done.\n\n${para}`,
    updatedAt: "2026-11-30T08:00:00Z",
  },
  { id: "art-9", slug: "share-an-ad-account", serviceId: "s-ads", title: "How do I share an ad account with my team?", summary: "Add people to an ad account and choose what they can do.", body: `${para}`, updatedAt: "2026-11-18T08:00:00Z" },

  // --- Blocks & appeals ---
  { id: "art-10", slug: "why-was-my-ad-account-blocked", serviceId: "s-block", title: "Why was my ad account blocked?", summary: "The most common reasons, and where to see yours.", body: `${para}\n\n## How to appeal\n\n${para}`, updatedAt: "2026-11-29T08:00:00Z" },
  { id: "art-11", slug: "how-to-appeal-a-block", serviceId: "s-block", title: "How do I appeal a block?", summary: "Send an appeal with proof from the block notice.", body: `${para}`, updatedAt: "2026-11-29T08:00:00Z" },

  // --- TikTok ads & policy ---
  { id: "art-12", slug: "which-tiktok-ads-are-not-allowed", serviceId: "s-policy", title: "Which TikTok ads are not allowed?", summary: "Products and claims TikTok doesn't allow in ads.", body: `${para}\n\n## Common reasons ads are rejected\n\n- Before-and-after claims\n- Missing landing page details\n\n${para}\n\n${para}`, updatedAt: "2026-11-27T08:00:00Z" },

  // --- New to Ecomdy (pre-sales) ---
  { id: "art-3", slug: "which-service-fits-me", serviceId: "s-new", title: "Which service fits me?", summary: "A quick guide for new customers.", body: `${para}`, updatedAt: "2026-11-20T08:00:00Z" },
  { id: "art-13", slug: "what-ecomdy-does", serviceId: "s-new", title: "What Ecomdy does", summary: "Ecomdy helps you run TikTok ads with agency accounts.", body: `${para}`, updatedAt: "2026-11-20T08:00:00Z" },
  { id: "art-14", slug: "pricing", serviceId: "s-new", title: "Pricing", summary: "How fees work and what's included.", body: `${para}`, updatedAt: "2026-11-20T08:00:00Z" },
];

/** Most-read articles, in order (D1 "Popular articles"). */
export const popularArticleIds: ID[] = ["art-1", "art-10", "art-12"];

/** Quick searches next to the D1 ask box. */
export const popularSearches: string[] = ["Top-up times", "Unblock an ad account", "Pricing", "TikTok ad rules"];

const known = { email: "an.nguyen@example.com", knownAccount: true, productIds: ["p-wl"] };

export const conversations: Conversation[] = [
  // Solved by the bot (A6)
  {
    id: "c-1", customer: known, productId: "p-wl", entry: "product_chat",
    issueType: "payment", status: "solved", assigneeId: null, appealId: null,
    createdAt: "2026-12-05T02:00:00Z", updatedAt: "2026-12-05T02:03:00Z",
    messages: [
      { id: "m-1", conversationId: "c-1", from: "customer", text: "My top-up isn't showing.", sentAt: "2026-12-05T02:00:00Z" },
      { id: "m-2", conversationId: "c-1", from: "bot", text: "Bank transfers can take up to 1 business day. This article shows how to check:", articleIds: ["art-1"], sentAt: "2026-12-05T02:00:05Z" },
      { id: "m-3", conversationId: "c-1", from: "customer", text: "Found it, thanks!", sentAt: "2026-12-05T02:03:00Z" },
    ],
  },
  // Bot couldn't help → waiting for the team (A7). Unassigned in the admin Inbox.
  {
    id: "c-2", customer: known, productId: "p-wl", entry: "product_chat",
    issueType: "payment", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-06T09:00:00Z", updatedAt: "2026-12-06T09:01:00Z",
    messages: [
      { id: "m-4", conversationId: "c-2", from: "customer", text: "I was charged twice for the same top-up.", sentAt: "2026-12-06T09:00:00Z" },
      { id: "m-5", conversationId: "c-2", from: "bot", text: "I can't answer this right now. Your question is saved and the team will reply here.", sentAt: "2026-12-06T09:00:05Z" },
    ],
  },
  // A person replied (A8)
  {
    id: "c-3", customer: { email: "binh.tran@example.com", knownAccount: true, productIds: ["p-tta"] },
    productId: "p-tta", entry: "product_chat", issueType: "ad_account", status: "team_replied",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-04T03:00:00Z", updatedAt: "2026-12-04T05:10:00Z",
    messages: [
      { id: "m-6", conversationId: "c-3", from: "customer", text: "My ad account has been in review for 3 days.", sentAt: "2026-12-04T03:00:00Z" },
      { id: "m-7", conversationId: "c-3", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-04T03:00:05Z" },
      { id: "m-8", conversationId: "c-3", from: "team", agentId: "a-linh", text: "Hi Binh, I've asked TikTok to speed up the review. I'll update you here by tomorrow.", sentAt: "2026-12-04T05:10:00Z" },
    ],
  },
  // Pre-sales question from the website, unknown email
  {
    id: "c-4", customer: { email: "new.shop@example.com", knownAccount: false, productIds: [] },
    productId: null, entry: "website", issueType: "pre_sales", status: "bot_answering",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-07T01:00:00Z", updatedAt: "2026-12-07T01:00:05Z",
    messages: [
      { id: "m-9", conversationId: "c-4", from: "customer", text: "Which service should I start with?", sentAt: "2026-12-07T01:00:00Z" },
      { id: "m-10", conversationId: "c-4", from: "bot", text: "Here's a short guide:", articleIds: ["art-3"], sentAt: "2026-12-07T01:00:05Z" },
    ],
  },
  // Account appeal (C2–C4)
  {
    id: "c-5", customer: { email: "chi.le@example.com", knownAccount: true, productIds: ["p-wl"] },
    productId: "p-wl", entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: null, appealId: "ap-1",
    createdAt: "2026-12-06T07:00:00Z", updatedAt: "2026-12-06T07:05:00Z",
    messages: [
      { id: "m-11", conversationId: "c-5", from: "customer", text: "My account was blocked. I'd like to appeal.", sentAt: "2026-12-06T07:00:00Z" },
      { id: "m-12", conversationId: "c-5", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-06T07:05:00Z" },
    ],
  },
];

export const blocks: AccountBlock[] = [
  {
    id: "b-1", productId: "p-wl", customerEmail: "chi.le@example.com",
    reason: "Payment method did not match the account owner.",
    blockedBy: "ecomdy", blockedAt: "2026-12-05T10:00:00Z",
    appealDeadline: null, // TO CONFIRM
  },
];

export const appeals: Appeal[] = [
  {
    id: "ap-1", blockId: "b-1", conversationId: "c-5",
    explanation: "The card belongs to my company. I've attached the business registration.",
    proof: [{ id: "f-1", fileName: "business-registration.pdf", mimeType: "application/pdf", sizeBytes: 240_000, url: "#" }],
    status: "sent", decisionReason: null, decidedBy: null,
    sentAt: "2026-12-06T07:05:00Z", decidedAt: null,
  },
];

export const internalNotes: InternalNote[] = [
  { id: "n-1", conversationId: "c-3", agentId: "a-linh", text: "Escalated to TikTok rep on 4 Dec.", createdAt: "2026-12-04T05:12:00Z" },
];
