/**
 * Fake data so both views can be built with no backend.
 * Covers every status so empty / loading / error / success screens can be tested.
 * Emails use example.com (reserved for examples).
 */
import type {
  AccountBlock, Agent, Appeal, Article, Conversation, InternalNote, Product,
} from "../types";

export const products: Product[] = [
  { id: "p-wl", name: "White Label" },
  { id: "p-tta", name: "TikTok Ads agency account" },
];

export const agents: Agent[] = [
  { id: "a-linh", firstName: "Linh", team: "ecomdy" },
  { id: "a-minh", firstName: "Minh", team: "ecomdy" },
];

export const articles: Article[] = [
  {
    id: "art-1", slug: "top-up-not-showing", productId: "p-wl",
    title: "My top-up isn't showing in my balance",
    summary: "Bank transfers can take up to 1 business day. Here's how to check.",
    body: "## Check the transfer\n\n1. Open **Balance → History**.\n2. Look for a pending top-up.\n\nIf it's been more than 1 business day, chat with us and attach your receipt.",
    updatedAt: "2026-11-28T08:00:00Z",
  },
  {
    id: "art-2", slug: "ad-account-review", productId: "p-tta",
    title: "Why is my ad account under review?",
    summary: "New ad accounts are reviewed before they can spend.",
    body: "Reviews usually finish within 24 hours. You'll get a message in chat when it's done.",
    updatedAt: "2026-11-30T08:00:00Z",
  },
  {
    id: "art-3", slug: "which-service-to-start", productId: null,
    title: "Which Ecomdy service should I start with?",
    summary: "A quick guide for new customers.",
    body: "Start with the service that matches where you sell…",
    updatedAt: "2026-11-20T08:00:00Z",
  },
];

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
