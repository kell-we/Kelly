/**
 * Fake data so both views can be built with no backend.
 * Covers every status so empty / loading / error / success screens can be tested.
 * Emails use example.com (reserved for examples).
 */
import type {
  ID, AccountBlock, Agent, Appeal, Article, BotAnswer, Conversation, HelpService, InternalNote,
  MostAskedItem, Partner, Product, ReplyTimeTarget, SavedReply,
} from "../types";

export const products: Product[] = [
  { id: "p-wl", name: "White Label" },
  { id: "p-tta", name: "TikTok Ads agency account" },
  // Partner products with real names (Brightway's new requests use these).
  { id: "p-topup", name: "Top-up" },
  { id: "p-ads", name: "Ads account" },
  { id: "p-billing", name: "Billing" },
  // Ecomdy's own products (no partner runs them). Website requests have no product.
  { id: "p-ads-manager", name: "Ads Manager" },
  { id: "p-media", name: "Ecomdy Media" },
  { id: "p-ecomdy-billing", name: "Billing" },
  // Nova Growth's own products.
  { id: "p-nova-billing", name: "Billing" },
  { id: "p-nova-topup", name: "Top-up" },
];

/** Two made-up white-label partners, so the privacy rule can be tested. */
export const partners: Partner[] = [
  { id: "pt-bright", name: "Brightway Ads", productIds: ["p-wl", "p-topup", "p-ads", "p-billing"] },
  { id: "pt-nova", name: "Nova Growth", productIds: ["p-wl", "p-nova-billing", "p-nova-topup"] },
];

export const agents: Agent[] = [
  { id: "a-linh", firstName: "Linh", team: "ecomdy", partnerId: null, email: "linh@ecomdy.example", role: "admin", status: "active" },
  { id: "a-minh", firstName: "Minh", team: "ecomdy", partnerId: null, email: "minh@ecomdy.example", role: "agent", status: "active" },
  { id: "a-hoa", firstName: "Hoa", team: "partner", partnerId: "pt-bright", email: "hoa.nguyen@brightway.example", role: "admin", status: "active" },
  { id: "a-mai", firstName: "Mai", team: "partner", partnerId: "pt-bright", email: "mai.tran@brightway.example", role: "agent", status: "active" },
  // Invited to Brightway's team, hasn't joined yet (A6 Settings → Team).
  { id: "a-lan", firstName: "Lan", team: "partner", partnerId: "pt-bright", email: "lan.pham@brightway.example", role: "agent", status: "invited" },
  { id: "a-tuan", firstName: "Tuan", team: "partner", partnerId: "pt-nova", email: "tuan.bui@novagrowth.example", role: "admin", status: "active" },
  { id: "a-vy", firstName: "Vy", team: "partner", partnerId: "pt-nova", email: "vy.dao@novagrowth.example", role: "agent", status: "active" },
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

/** Customer with a block Brightway placed (c-13, c-14). */
const phuong = { email: "phuong.ly@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10549" };

const known = { email: "an.nguyen@example.com", knownAccount: true, productIds: ["p-topup", "p-billing"], accountId: "AC-10284" };

export const conversations: Conversation[] = [
  // Bot couldn't help → Hoa replied → the customer confirmed it's solved (A6)
  {
    id: "c-1", title: "Top-up not reflected", summary: "Customer's top-up wasn't showing in their balance. Hoa confirmed it arrived.",
    customer: known, productId: "p-topup", partnerId: "pt-bright", handledBy: "partner", escalation: null, entry: "product_chat",
    issueType: "payment", status: "solved", assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-05T02:00:00Z", updatedAt: "2026-12-05T02:08:00Z",
    messages: [
      { id: "m-1", conversationId: "c-1", from: "customer", text: "My top-up isn't showing.", sentAt: "2026-12-05T02:00:00Z" },
      { id: "m-2", conversationId: "c-1", from: "bot", text: "Card top-ups show straight away; bank transfers can take up to 1 working day. You can check Balance → History.", sentAt: "2026-12-05T02:01:00Z" },
      { id: "m-29", conversationId: "c-1", from: "customer", text: "It's not there yet. I still need help.", sentAt: "2026-12-05T02:03:00Z" },
      { id: "m-30", conversationId: "c-1", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-05T02:04:00Z" },
      { id: "m-28", conversationId: "c-1", from: "team", agentId: "a-hoa", text: "Hi, I found your top-up. It's in your balance now: you can see it in Balance → History.", sentAt: "2026-12-05T02:06:00Z" },
      { id: "m-3", conversationId: "c-1", from: "customer", text: "Found it, thanks!", sentAt: "2026-12-05T02:08:00Z" },
    ],
  },
  // An's earlier request: Hoa escalated it, Linh (Ecomdy) solved it. A past ESCALATED request, so Ecomdy sees it under
  // An's past requests on c-2 (c-1 stays hidden from Ecomdy: never escalated).
  {
    id: "c-28", title: "Refund went to an expired card", summary: "Customer's refund was sent to a card that had expired. Ecomdy billing moved it to their new card.",
    customer: known, productId: "p-billing", partnerId: "pt-bright", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Refund bounced off an expired card. We can't resend refunds: needs Ecomdy billing.", agentId: "a-hoa", at: "2026-11-18T03:08:00Z" },
    entry: "product_chat",
    issueType: "payment", status: "solved", assigneeId: "a-linh", appealId: null,
    createdAt: "2026-11-18T03:00:00Z", updatedAt: "2026-11-18T03:14:00Z",
    messages: [
      { id: "m-113", conversationId: "c-28", from: "customer", text: "My refund was sent to a card that expired last month.", sentAt: "2026-11-18T03:00:00Z" },
      { id: "m-114", conversationId: "c-28", from: "bot", text: "Refunds to an expired card usually come back to us within 5 working days, then we send them again.", sentAt: "2026-11-18T03:01:00Z" },
      { id: "m-115", conversationId: "c-28", from: "customer", text: "It's been two weeks. I still need help.", sentAt: "2026-11-18T03:03:00Z" },
      { id: "m-116", conversationId: "c-28", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-11-18T03:04:00Z" },
      { id: "m-117", conversationId: "c-28", from: "team", agentId: "a-hoa", text: "Hi An, I can see the refund came back. Sending it again needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-11-18T03:06:00Z" },
      { id: "m-118", conversationId: "c-28", from: "team", agentId: "a-linh", text: "Hi An, I've sent the refund to your new card ending 4821. It shows in 3–5 working days.", sentAt: "2026-11-18T03:12:00Z" },
      { id: "m-119", conversationId: "c-28", from: "customer", text: "It's on my new card now. Thank you!", sentAt: "2026-11-18T03:14:00Z" },
    ],
  },
  // Bot couldn't help (A7); Brightway's admin escalated it to Ecomdy. Shows in Ecomdy's Escalated tab.
  {
    id: "c-2", title: "Charged twice for a top-up", summary: "Customer was charged twice for one top-up and wants the extra charge refunded.",
    customer: known, productId: "p-billing", partnerId: "pt-bright", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Double charge on one top-up: needs Ecomdy billing to check.", agentId: "a-hoa", at: "2026-12-06T09:08:00Z" },
    entry: "product_chat",
    issueType: "payment", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-06T09:00:00Z", updatedAt: "2026-12-06T09:08:00Z",
    messages: [
      { id: "m-4", conversationId: "c-2", from: "customer", text: "I was charged twice for the same top-up.", sentAt: "2026-12-06T09:00:00Z" },
      { id: "m-5", conversationId: "c-2", from: "bot", text: "A second charge is often a pending hold that drops off in 3–5 working days. Balance → History shows which ones went through.", sentAt: "2026-12-06T09:01:00Z" },
      { id: "m-31", conversationId: "c-2", from: "customer", text: "Both went through. I still need help.", sentAt: "2026-12-06T09:03:00Z" },
      { id: "m-32", conversationId: "c-2", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-06T09:04:00Z" },
      // Hoa tried first: she can see both charges but can't refund one, so she escalated (note n-5).
      { id: "m-110", conversationId: "c-2", from: "team", agentId: "a-hoa", text: "Hi An, I can see both charges. Refunding one of them needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-12-06T09:06:00Z" },
    ],
  },
  // A person replied (A8)
  {
    id: "c-3", title: "Ad account stuck in review", summary: "Customer's new ad account has been in review for 3 days and they can't spend yet.",
    customer: { email: "binh.tran@example.com", knownAccount: true, productIds: ["p-tta"], accountId: "AC-10311" },
    productId: "p-tta", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "team_replied",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-04T03:00:00Z", updatedAt: "2026-12-04T03:04:00Z",
    messages: [
      { id: "m-6", conversationId: "c-3", from: "customer", text: "My ad account has been in review for 3 days.", sentAt: "2026-12-04T03:00:00Z" },
      { id: "m-7", conversationId: "c-3", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-04T03:01:00Z" },
      { id: "m-8", conversationId: "c-3", from: "team", agentId: "a-linh", text: "Hi Binh, I've asked TikTok to speed up the review. I'll update you here by tomorrow.", sentAt: "2026-12-04T03:03:00Z" },
    ],
  },
  // Pre-sales question from the website, unknown email
  {
    id: "c-4", title: "Which service to start with", summary: "New customer asking which service to start with.",
    customer: { email: "new.shop@example.com", knownAccount: false, productIds: [] },
    productId: null, partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "website", issueType: "pre_sales", status: "bot_answering",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-07T01:00:00Z", updatedAt: "2026-12-07T01:00:05Z",
    messages: [
      { id: "m-9", conversationId: "c-4", from: "customer", text: "Which service should I start with?", sentAt: "2026-12-07T01:00:00Z" },
      { id: "m-10", conversationId: "c-4", from: "bot", text: "Here's a short guide:", articleIds: ["art-3"], sentAt: "2026-12-07T01:00:05Z" },
    ],
  },
  // Account appeal (C2–C4). Ecomdy placed the block, so Ecomdy decides (Ecomdy Appeals tab).
  {
    id: "c-5", title: "Appeal: account blocked", summary: "Customer is appealing a block on their account. Says the card belongs to their company and sent the business registration.",
    customer: { email: "chi.le@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10357" },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: null, appealId: "ap-1",
    createdAt: "2026-12-06T07:00:00Z", updatedAt: "2026-12-06T07:05:00Z",
    messages: [
      { id: "m-11", conversationId: "c-5", from: "customer", text: "My account was blocked. I'd like to appeal.", sentAt: "2026-12-06T07:00:00Z" },
      { id: "m-43", conversationId: "c-5", from: "bot", text: "Your account is blocked because the payment method didn't match the account owner. If the card is yours, you can appeal with proof.", sentAt: "2026-12-06T07:01:00Z" },
      { id: "m-44", conversationId: "c-5", from: "customer", text: "The card belongs to my company. I've attached the business registration.", attachments: [{ id: "f-1", fileName: "business-registration.pdf", mimeType: "application/pdf", sizeBytes: 240_000, url: "#" }], sentAt: "2026-12-06T07:04:00Z" },
      { id: "m-12", conversationId: "c-5", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-06T07:05:00Z" },
    ],
  },
  // Team asked for more info → waiting for the customer (reply-time clock paused).
  {
    id: "c-6", title: "Card top-up failed", summary: "Card top-up failed but the money left the customer's bank. Waiting for their bank statement.",
    customer: { email: "dung.pham@example.com", knownAccount: true, productIds: ["p-topup"], accountId: "AC-10402" },
    productId: "p-topup", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "payment", status: "waiting_for_customer",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-06T02:00:00Z", updatedAt: "2026-12-06T03:00:00Z",
    messages: [
      { id: "m-13", conversationId: "c-6", from: "customer", text: "My card top-up failed but money left my bank.", sentAt: "2026-12-06T02:00:00Z" },
      { id: "m-14", conversationId: "c-6", from: "bot", text: "When a card top-up fails, your bank usually returns the money within 3–5 working days.", sentAt: "2026-12-06T02:01:00Z" },
      { id: "m-33", conversationId: "c-6", from: "customer", text: "It's been a day already. I still need help.", sentAt: "2026-12-06T02:03:00Z" },
      { id: "m-34", conversationId: "c-6", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-06T02:04:00Z" },
      { id: "m-15", conversationId: "c-6", from: "team", agentId: "a-hoa", text: "Could you send a screenshot of the bank statement line? Then I can trace it.", sentAt: "2026-12-06T03:00:00Z" },
    ],
  },
  // Another partner's customer. Brightway must NOT see this one.
  {
    id: "c-7", title: "Add a teammate to an ad account", summary: "Customer wants to add a teammate to their ad account.",
    customer: { email: "em.vo@example.com", knownAccount: true, productIds: ["p-wl"], accountId: "AC-10419" },
    productId: "p-wl", partnerId: "pt-nova", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-07T00:30:00Z", updatedAt: "2026-12-07T00:30:05Z",
    messages: [
      { id: "m-16", conversationId: "c-7", from: "customer", text: "How do I add my teammate to the ad account?", sentAt: "2026-12-07T00:30:00Z" },
      { id: "m-17", conversationId: "c-7", from: "bot", text: "I can't answer this right now. Your question is saved and the team will reply here.", sentAt: "2026-12-07T00:30:05Z" },
    ],
  },
  // Escalated, then Ecomdy sent it back to the partner with a note.
  {
    id: "c-8", title: "Card top-up declined", summary: "Every card top-up gets declined. The customer needs to verify their card again.",
    customer: { email: "giang.ho@example.com", knownAccount: true, productIds: ["p-topup"], accountId: "AC-10466" },
    productId: "p-topup", partnerId: "pt-bright", handledBy: "partner",
    escalation: { state: "sent_back", note: "Not a billing problem: the customer needs to re-verify their card in your portal.", agentId: "a-minh", at: "2026-12-06T10:00:00Z" },
    entry: "product_chat", issueType: "payment", status: "waiting_for_team",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-05T08:00:00Z", updatedAt: "2026-12-06T10:00:00Z",
    messages: [
      { id: "m-18", conversationId: "c-8", from: "customer", text: "Every card top-up gets declined.", sentAt: "2026-12-05T08:00:00Z" },
      { id: "m-19", conversationId: "c-8", from: "bot", text: "Banks often decline online or overseas payments. Ask your bank to allow them, or try another card.", sentAt: "2026-12-05T08:01:00Z" },
      { id: "m-35", conversationId: "c-8", from: "customer", text: "My bank says the card is fine. I still need help.", sentAt: "2026-12-05T08:03:00Z" },
      { id: "m-36", conversationId: "c-8", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-05T08:04:00Z" },
    ],
  },
  // Appeal of a block the PARTNER placed, so the partner decides (partner Appeals tab).
  {
    id: "c-9", title: "Appeal: account blocked", summary: "Customer paid the overdue invoice and is asking to be unblocked.",
    customer: { email: "hai.do@example.com", knownAccount: true, productIds: ["p-wl"], accountId: "AC-10473" },
    productId: "p-wl", partnerId: "pt-nova", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: null, appealId: "ap-2",
    createdAt: "2026-12-06T11:00:00Z", updatedAt: "2026-12-06T11:05:00Z",
    messages: [
      { id: "m-20", conversationId: "c-9", from: "customer", text: "I paid the overdue invoice. Please unblock my account.", sentAt: "2026-12-06T11:00:00Z" },
      { id: "m-21", conversationId: "c-9", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-06T11:05:00Z" },
    ],
  },
  // Brightway, Open (no owner) and late: payment target is 4 business hours, waiting since 3 Dec.
  {
    id: "c-10", title: "Bank transfer top-up missing", summary: "Customer's bank transfer top-up from this morning isn't in their balance yet.",
    customer: { email: "khanh.bui@example.com", knownAccount: true, productIds: ["p-topup"], accountId: "AC-10508" },
    productId: "p-topup", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "payment", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:04:00Z",
    messages: [
      { id: "m-22", conversationId: "c-10", from: "customer", text: "I sent a bank transfer top-up this morning and it still isn't in my balance.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-23", conversationId: "c-10", from: "bot", text: "Bank transfers take 1–2 working days to show up. Make sure you added the payment reference.", sentAt: "2026-12-03T02:01:00Z" },
      { id: "m-37", conversationId: "c-10", from: "customer", text: "I added the reference. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-38", conversationId: "c-10", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:04:00Z" },
    ],
  },
  // ---------- Ecomdy's own customers (Ecomdy Inbox, A7d). Times are set relative to now at the bottom. ----------
  // Open and late: nobody has picked it up.
  {
    id: "c-16", title: "Ads Manager keeps logging me out", summary: "Customer gets logged out of Ads Manager every few minutes and can't finish setting up a campaign.",
    customer: { email: "tuan.vo@example.com", knownAccount: true, productIds: ["p-ads-manager"], accountId: "AC-20114" },
    productId: "p-ads-manager", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:06:00Z",
    messages: [
      { id: "m-58", conversationId: "c-16", from: "customer", text: "Ads Manager keeps logging me out every few minutes.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-59", conversationId: "c-16", from: "bot", text: "Try clearing your browser cookies, then sign in again. Private windows can also log you out.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-60", conversationId: "c-16", from: "customer", text: "I cleared them and it still happens. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-61", conversationId: "c-16", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
    ],
  },
  // Open, asked on the website without a product (shows as "Website").
  {
    id: "c-17", title: "Which plan fits a new shop", summary: "New shop owner asking which Ecomdy service to start with for a small budget.",
    customer: { email: "kim.ngo@example.com", knownAccount: false, productIds: [] },
    productId: null, partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "website", issueType: "pre_sales", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:06:00Z",
    messages: [
      { id: "m-62", conversationId: "c-17", from: "customer", text: "I'm opening a small online shop. Which of your services should I start with?", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-63", conversationId: "c-17", from: "bot", text: "Most new shops start with Ads Manager. You can compare plans on our Pricing page.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-64", conversationId: "c-17", from: "customer", text: "My budget is small. I still need help choosing.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-65", conversationId: "c-17", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
    ],
  },
  // In progress (Linh).
  {
    id: "c-18", title: "Campaign report missing", summary: "Customer's weekly Ecomdy Media campaign report didn't arrive this Monday.",
    customer: { email: "lan.huynh@example.com", knownAccount: true, productIds: ["p-media"], accountId: "AC-20133" },
    productId: "p-media", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "general", status: "waiting_for_team",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:08:00Z",
    messages: [
      { id: "m-66", conversationId: "c-18", from: "customer", text: "My weekly campaign report didn't arrive this Monday.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-67", conversationId: "c-18", from: "bot", text: "Reports are sent every Monday by 10:00. Check your spam folder, or download it in Reports.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-68", conversationId: "c-18", from: "customer", text: "It's not in spam and Reports is empty. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-69", conversationId: "c-18", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
      { id: "m-111", conversationId: "c-18", from: "team", agentId: "a-linh", text: "Hi Lan, sorry your report didn't arrive. I'm checking why it wasn't sent this week and will update you here today.", sentAt: "2026-12-03T02:08:00Z" },
    ],
  },
  // In progress (Minh).
  {
    id: "c-19", title: "Refund for unused balance", summary: "Customer is closing their account and wants the unused balance refunded.",
    customer: { email: "quoc.dang@example.com", knownAccount: true, productIds: ["p-ecomdy-billing"], accountId: "AC-20147" },
    productId: "p-ecomdy-billing", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "payment", status: "waiting_for_team",
    assigneeId: "a-minh", appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:07:00Z",
    messages: [
      { id: "m-70", conversationId: "c-19", from: "customer", text: "I'm closing my account. Can I get my unused balance back?", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-71", conversationId: "c-19", from: "bot", text: "Unused balance can be refunded to the card you paid with. It takes 5–10 working days.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-72", conversationId: "c-19", from: "customer", text: "I paid by bank transfer, not card. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-73", conversationId: "c-19", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
      { id: "m-112", conversationId: "c-19", from: "team", agentId: "a-minh", text: "Hi Quoc, we can refund your balance to a bank account instead. I'm preparing the refund and will confirm the steps here today.", sentAt: "2026-12-03T02:07:00Z" },
    ],
  },
  // Waiting for customer (Linh asked a question).
  {
    id: "c-20", title: "Pixel not tracking purchases", summary: "Customer's pixel shows page views but no purchases since they changed their checkout.",
    customer: { email: "my.tran@example.com", knownAccount: true, productIds: ["p-ads-manager"], accountId: "AC-20162" },
    productId: "p-ads-manager", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_customer",
    assigneeId: "a-linh", appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:08:00Z",
    messages: [
      { id: "m-74", conversationId: "c-20", from: "customer", text: "My pixel shows page views but no purchases.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-75", conversationId: "c-20", from: "bot", text: "Check the purchase event is on your order-confirmation page. Our setup guide shows how.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-76", conversationId: "c-20", from: "customer", text: "I changed my checkout last week and now it's broken. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-77", conversationId: "c-20", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
      { id: "m-78", conversationId: "c-20", from: "team", agentId: "a-linh", text: "Hi My, could you send me the link to your new order-confirmation page? Then I can check the event.", sentAt: "2026-12-03T02:08:00Z" },
    ],
  },
  // Solved (Minh).
  {
    id: "c-21", title: "Change invoice address", summary: "Customer needed the company address on their invoices changed. Minh updated it.",
    customer: { email: "son.le@example.com", knownAccount: true, productIds: ["p-ecomdy-billing"], accountId: "AC-20175" },
    productId: "p-ecomdy-billing", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "general", status: "solved",
    assigneeId: "a-minh", appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:10:00Z",
    messages: [
      { id: "m-79", conversationId: "c-21", from: "customer", text: "Our company moved. How do I change the address on invoices?", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-80", conversationId: "c-21", from: "bot", text: "You can change it in Billing → Company details. New invoices use the new address.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-81", conversationId: "c-21", from: "customer", text: "That page is locked for me. I still need help.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-82", conversationId: "c-21", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:06:00Z" },
      { id: "m-83", conversationId: "c-21", from: "team", agentId: "a-minh", text: "Hi Son, I've updated the address for you. You can check it in Billing → Company details, and new invoices will use it.", sentAt: "2026-12-03T02:08:00Z" },
      { id: "m-84", conversationId: "c-21", from: "customer", text: "I can see the new address now. That's fixed, thank you!", sentAt: "2026-12-03T02:10:00Z" },
    ],
  },
  // Appeal of a block Ecomdy placed on its own customer. Not in the Ecomdy Inbox: it goes to Ecomdy Appeals (A7e).
  {
    id: "c-22", title: "Appeal: account blocked", summary: "Customer says the ads that got the account blocked were run by a former employee.",
    customer: { email: "hung.pham@example.com", knownAccount: true, productIds: ["p-ads-manager"], accountId: "AC-20188" },
    productId: "p-ads-manager", partnerId: null, handledBy: "ecomdy", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: null, appealId: "ap-5",
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:02:00Z",
    messages: [
      { id: "m-85", conversationId: "c-22", from: "customer", text: "My account was blocked. The ads were run by a former employee.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-86", conversationId: "c-22", from: "bot", text: "I've passed your appeal to the team. They'll reply here.", sentAt: "2026-12-03T02:02:00Z" },
    ],
  },
  // ---------- More escalated requests (partner tried first, or nobody replied in time). Times set relative to now at the bottom. ----------
  // Brightway → Ecomdy: Mai replied, couldn't fix it, escalated (like c-2).
  {
    id: "c-23", title: "Ad account suspended, no reason given", summary: "Customer's ad account was suspended overnight with no reason shown. Mai checked; only Ecomdy can ask TikTok why.",
    customer: { email: "duc.nguyen@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10577" },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Suspended by TikTok with no reason shown. We can't see why from our side: please ask TikTok.", agentId: "a-mai", at: "2026-12-03T02:08:00Z" },
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:08:00Z",
    messages: [
      { id: "m-87", conversationId: "c-23", from: "customer", text: "My ad account was suspended overnight. There's no reason shown.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-88", conversationId: "c-23", from: "bot", text: "Suspensions usually come with an email from TikTok. Check your inbox and spam for the reason.", sentAt: "2026-12-03T02:01:00Z" },
      { id: "m-89", conversationId: "c-23", from: "customer", text: "There's no email. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-90", conversationId: "c-23", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-91", conversationId: "c-23", from: "team", agentId: "a-mai", text: "Hi Duc, I've checked your account. The suspension came from TikTok, and this needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-12-03T02:06:00Z" },
    ],
  },
  // Nova → Ecomdy: Vy replied, couldn't fix it, escalated.
  {
    id: "c-24", title: "Invoice shows wrong company name", summary: "Customer's invoices show an old company name. Vy can't change invoice details for past months.",
    customer: { email: "thao.pham@example.com", knownAccount: true, productIds: ["p-nova-billing"], accountId: "NV-3021" },
    productId: "p-nova-billing", partnerId: "pt-nova", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Past invoices need reissuing with the new company name. We can only change future ones.", agentId: "a-vy", at: "2026-12-03T02:09:00Z" },
    entry: "product_chat", issueType: "general", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:09:00Z",
    messages: [
      { id: "m-92", conversationId: "c-24", from: "customer", text: "Our invoices still show our old company name.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-93", conversationId: "c-24", from: "bot", text: "You can update your company name in Billing → Company details. New invoices will use it.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-94", conversationId: "c-24", from: "customer", text: "I need last month's invoices fixed too. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-95", conversationId: "c-24", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:05:00Z" },
      { id: "m-96", conversationId: "c-24", from: "team", agentId: "a-vy", text: "Hi Thao, I've updated your company name, so new invoices are right. Fixing last month's invoices needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-12-03T02:07:00Z" },
    ],
  },
  // Nova → Ecomdy: Tuan replied, couldn't fix it, escalated.
  {
    id: "c-25", title: "Top-up stuck as pending", summary: "Customer's card top-up has shown as pending since yesterday. Tuan can't see it on the payment side.",
    customer: { email: "khoa.lam@example.com", knownAccount: true, productIds: ["p-nova-topup"], accountId: "NV-3048" },
    productId: "p-nova-topup", partnerId: "pt-nova", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Top-up pending since yesterday; nothing on our side. Needs a check with the payment provider.", agentId: "a-tuan", at: "2026-12-03T02:08:00Z" },
    entry: "product_chat", issueType: "payment", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:08:00Z",
    messages: [
      { id: "m-97", conversationId: "c-25", from: "customer", text: "My top-up has said pending since yesterday.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-98", conversationId: "c-25", from: "bot", text: "Card top-ups usually clear within 1 hour. Bank checks can take up to 1 working day.", sentAt: "2026-12-03T02:01:00Z" },
      { id: "m-99", conversationId: "c-25", from: "customer", text: "It's been more than a day. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-100", conversationId: "c-25", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:04:00Z" },
      { id: "m-101", conversationId: "c-25", from: "team", agentId: "a-tuan", text: "Hi Khoa, I can see the top-up but not why it's stuck. This needs our specialist team, so I've passed it on. They'll reply here in this chat.", sentAt: "2026-12-03T02:06:00Z" },
    ],
  },
  // Brightway, auto-escalated: nobody replied within the team's limit (like c-15, already escalated).
  {
    id: "c-26", title: "Can't download invoice", summary: "Customer gets an error when downloading last month's invoice.",
    customer: { email: "hanh.do@example.com", knownAccount: true, productIds: ["p-billing"], accountId: "AC-10583" },
    productId: "p-billing", partnerId: "pt-bright", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Auto: late", agentId: "a-hoa", at: "2026-12-03T02:05:00Z" },
    entry: "product_chat", issueType: "general", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:04:00Z",
    messages: [
      { id: "m-102", conversationId: "c-26", from: "customer", text: "I get an error when I download last month's invoice.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-103", conversationId: "c-26", from: "bot", text: "Try another browser, or download it from Billing → Invoices on a computer.", sentAt: "2026-12-03T02:01:00Z" },
      { id: "m-104", conversationId: "c-26", from: "customer", text: "Same error on my computer. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-105", conversationId: "c-26", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:04:00Z" },
    ],
  },
  // Nova, auto-escalated: nobody replied within the team's limit (already escalated).
  {
    id: "c-27", title: "Top-up not showing after transfer", summary: "Customer's bank transfer top-up isn't in their balance.",
    customer: { email: "nhi.vu@example.com", knownAccount: true, productIds: ["p-nova-topup"], accountId: "NV-3055" },
    productId: "p-nova-topup", partnerId: "pt-nova", handledBy: "ecomdy",
    escalation: { state: "escalated", note: "Auto: late", agentId: "a-tuan", at: "2026-12-03T02:05:00Z" },
    entry: "product_chat", issueType: "payment", status: "waiting_for_team", assigneeId: null, appealId: null,
    createdAt: "2026-12-03T02:00:00Z", updatedAt: "2026-12-03T02:05:00Z",
    messages: [
      { id: "m-106", conversationId: "c-27", from: "customer", text: "I sent a bank transfer top-up but it's not in my balance.", sentAt: "2026-12-03T02:00:00Z" },
      { id: "m-107", conversationId: "c-27", from: "bot", text: "Bank transfers take 1–2 working days. Make sure you added the payment reference.", sentAt: "2026-12-03T02:02:00Z" },
      { id: "m-108", conversationId: "c-27", from: "customer", text: "I added it. I still need help.", sentAt: "2026-12-03T02:03:00Z" },
      { id: "m-109", conversationId: "c-27", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T02:05:00Z" },
    ],
  },
  // Brightway, Open (no owner), email not found.
  {
    id: "c-11", title: "Change ad account time zone", summary: "Customer wants to change the time zone on their ads account.",
    customer: { email: "linh.mai@example.com", knownAccount: false, productIds: [] },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-07T02:30:00Z", updatedAt: "2026-12-07T02:34:00Z",
    messages: [
      { id: "m-24", conversationId: "c-11", from: "customer", text: "How do I change the time zone on my ads account?", sentAt: "2026-12-07T02:30:00Z" },
      { id: "m-25", conversationId: "c-11", from: "bot", text: "The time zone is set when the ad account is created. You can see it in Ads account → Settings.", sentAt: "2026-12-07T02:31:00Z" },
      { id: "m-39", conversationId: "c-11", from: "customer", text: "I need to change it, not just see it. I still need help.", sentAt: "2026-12-07T02:33:00Z" },
      { id: "m-40", conversationId: "c-11", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-07T02:34:00Z" },
    ],
  },
  // Brightway, In progress (Hoa) and late: general target is 1 business day, waiting since 4 Dec.
  {
    id: "c-12", title: "Invoice request", summary: "Customer needs an invoice that shows their company's tax number.",
    customer: { email: "nam.trinh@example.com", knownAccount: true, productIds: ["p-billing"], accountId: "AC-10531" },
    productId: "p-billing", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "general", status: "waiting_for_team",
    assigneeId: "a-hoa", appealId: null,
    createdAt: "2026-12-04T03:00:00Z", updatedAt: "2026-12-04T03:04:00Z",
    messages: [
      { id: "m-26", conversationId: "c-12", from: "customer", text: "I need an invoice with my company's tax number on it.", sentAt: "2026-12-04T03:00:00Z" },
      { id: "m-27", conversationId: "c-12", from: "bot", text: "You can download invoices in Billing → Invoices. They use the company details on your account.", sentAt: "2026-12-04T03:01:00Z" },
      { id: "m-41", conversationId: "c-12", from: "customer", text: "My invoice has no tax number. I still need help.", sentAt: "2026-12-04T03:03:00Z" },
      { id: "m-42", conversationId: "c-12", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-04T03:04:00Z" },
    ],
  },
  // Brightway, nobody picked it up: over the auto-escalate limit (8 working hours late), so the admin app
  // escalates it to Ecomdy on load ("Auto: late", owner "Ecomdy team"). Times are set relative to now below.
  {
    id: "c-15", title: "Ads stopped after payment", summary: "Customer's ads stopped running even though their card payment went through.",
    customer: { email: "quan.vu@example.com", knownAccount: true, productIds: ["p-ads"], accountId: "AC-10562" },
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "ad_account", status: "waiting_for_team",
    assigneeId: null, appealId: null,
    createdAt: "2026-12-03T03:00:00Z", updatedAt: "2026-12-03T03:04:00Z",
    messages: [
      { id: "m-54", conversationId: "c-15", from: "customer", text: "My ads stopped running, but my card payment went through.", sentAt: "2026-12-03T03:00:00Z" },
      { id: "m-55", conversationId: "c-15", from: "bot", text: "Ads can pause while a payment is checked. This usually clears within 1 hour.", sentAt: "2026-12-03T03:01:00Z" },
      { id: "m-56", conversationId: "c-15", from: "customer", text: "It's been 3 hours and they're still stopped. I still need help.", sentAt: "2026-12-03T03:03:00Z" },
      { id: "m-57", conversationId: "c-15", from: "bot", text: "I've passed this to the team. They'll reply here.", sentAt: "2026-12-03T03:04:00Z" },
    ],
  },
  // Appeal of a block BRIGHTWAY placed (b-3, by Mai), so Brightway decides (A4). Second appeal on this block.
  {
    id: "c-13", title: "Appeal: account blocked", summary: "Second appeal: the customer says they own the card and sent their full November statement with their name on it.",
    customer: phuong,
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "waiting_for_team",
    assigneeId: "a-hoa", appealId: "ap-4",
    createdAt: "2026-12-07T01:00:00Z", updatedAt: "2026-12-07T01:06:00Z",
    messages: [
      { id: "m-45", conversationId: "c-13", from: "customer", text: "My ads account is still blocked. Why?", sentAt: "2026-12-07T01:00:00Z" },
      { id: "m-46", conversationId: "c-13", from: "bot", text: "Your account was blocked on 2 Dec because ad spend didn't match your top-ups. If this is a mistake, you can appeal with proof.", sentAt: "2026-12-07T01:01:00Z" },
      { id: "m-47", conversationId: "c-13", from: "customer", text: "I'm the card owner. Here's my full November card statement with my name on it.", attachments: [{ id: "f-4", fileName: "card-statement-nov.pdf", mimeType: "application/pdf", sizeBytes: 310_000, url: "#" }], sentAt: "2026-12-07T01:05:00Z" },
      { id: "m-48", conversationId: "c-13", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-07T01:06:00Z" },
    ],
  },
  // The FIRST appeal on the same block, already decided: Hoa kept the block (appeal history for c-13).
  {
    id: "c-14", title: "First appeal: account blocked", summary: "First appeal: the customer sent a statement screenshot without the card owner's name. Block kept.",
    customer: phuong,
    productId: "p-ads", partnerId: "pt-bright", handledBy: "partner", escalation: null,
    entry: "product_chat", issueType: "account_blocked", status: "solved",
    assigneeId: "a-hoa", appealId: "ap-3",
    createdAt: "2026-12-02T03:00:00Z", updatedAt: "2026-12-03T02:00:00Z",
    messages: [
      { id: "m-49", conversationId: "c-14", from: "customer", text: "My ads account is blocked. I didn't do anything wrong.", sentAt: "2026-12-02T03:00:00Z" },
      { id: "m-50", conversationId: "c-14", from: "bot", text: "Your account was blocked because ad spend didn't match your top-ups. If this is a mistake, you can appeal with proof.", sentAt: "2026-12-02T03:01:00Z" },
      { id: "m-51", conversationId: "c-14", from: "customer", text: "The card is mine. Statement attached.", attachments: [{ id: "f-3", fileName: "statement-screenshot.png", mimeType: "image/png", sizeBytes: 150_000, url: "#" }], sentAt: "2026-12-02T03:04:00Z" },
      { id: "m-52", conversationId: "c-14", from: "bot", text: "Your appeal is sent. The team will reply here.", sentAt: "2026-12-02T03:05:00Z" },
      { id: "m-53", conversationId: "c-14", from: "team", agentId: "a-hoa", text: "Your account stays blocked: The statement doesn't show the card owner's name. Send a full statement with your name on it.", sentAt: "2026-12-03T02:00:00Z" },
    ],
  },
];

export const blocks: AccountBlock[] = [
  {
    id: "b-1", productId: "p-ads", partnerId: "pt-bright", customerEmail: "chi.le@example.com",
    reason: "Payment method did not match the account owner.",
    blockedBy: "ecomdy", blockedAt: "2026-12-05T10:00:00Z",
    appealDeadline: null, // TO CONFIRM
  },
  {
    id: "b-2", productId: "p-wl", partnerId: "pt-nova", customerEmail: "hai.do@example.com",
    reason: "Invoice overdue by more than 14 days.",
    blockedBy: "partner", blockedAt: "2026-12-04T10:00:00Z",
    appealDeadline: "2026-12-18T10:00:00Z",
  },
  {
    id: "b-3", productId: "p-ads", partnerId: "pt-bright", customerEmail: "phuong.ly@example.com",
    reason: "Ad spend didn't match the top-ups on the account (possible card fraud).",
    blockedBy: "partner", blockedByAgentId: "a-mai", blockedAt: "2026-12-02T02:00:00Z",
    appealDeadline: "2026-12-16T02:00:00Z",
  },
  // Ecomdy's own customer, blocked by Ecomdy (c-22 appeals it).
  {
    id: "b-4", productId: "p-ads-manager", partnerId: null, customerEmail: "hung.pham@example.com",
    reason: "Ads broke the rules on misleading health claims.",
    blockedBy: "ecomdy", blockedByAgentId: "a-minh", blockedAt: "2026-12-02T03:00:00Z",
    appealDeadline: "2026-12-16T03:00:00Z",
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
  {
    id: "ap-2", blockId: "b-2", conversationId: "c-9",
    explanation: "I paid the overdue invoice yesterday. Receipt attached.",
    proof: [{ id: "f-2", fileName: "receipt.png", mimeType: "image/png", sizeBytes: 180_000, url: "#" }],
    status: "sent", decisionReason: null, decidedBy: null,
    sentAt: "2026-12-06T11:05:00Z", decidedAt: null,
  },
  // b-3 (Brightway's block): first appeal kept blocked, second waiting for a decision.
  {
    id: "ap-3", blockId: "b-3", conversationId: "c-14",
    explanation: "The card is mine. Statement attached.",
    proof: [{ id: "f-3", fileName: "statement-screenshot.png", mimeType: "image/png", sizeBytes: 150_000, url: "#" }],
    status: "kept_blocked", decisionReason: "The statement doesn't show the card owner's name. Send a full statement with your name on it.",
    decidedBy: "a-hoa", sentAt: "2026-12-02T03:05:00Z", decidedAt: "2026-12-03T02:00:00Z",
  },
  {
    id: "ap-4", blockId: "b-3", conversationId: "c-13",
    explanation: "I'm the card owner. Here's my full November card statement with my name on it.",
    proof: [{ id: "f-4", fileName: "card-statement-nov.pdf", mimeType: "application/pdf", sizeBytes: 310_000, url: "#" }],
    status: "sent", decisionReason: null, decidedBy: null,
    sentAt: "2026-12-07T01:06:00Z", decidedAt: null,
  },
  {
    id: "ap-5", blockId: "b-4", conversationId: "c-22",
    explanation: "The ads were run by a former employee. I've removed their access and attached the proof.",
    proof: [{ id: "f-5", fileName: "access-removed.png", mimeType: "image/png", sizeBytes: 180_000, url: "#" }],
    status: "sent", decisionReason: null, decidedBy: null,
    sentAt: "2026-12-03T02:02:00Z", decidedAt: null,
  },
];

export const internalNotes: InternalNote[] = [
  { id: "n-1", conversationId: "c-3", agentId: "a-linh", text: "Asked our TikTok rep to speed up the review.", createdAt: "2026-12-04T03:04:00Z" },
  // Why the partner couldn't fix it before escalating (c-2, c-23, c-24, c-25).
  { id: "n-5", conversationId: "c-2", agentId: "a-hoa", text: "Refunds need billing access we don't have. Both charges settled, so Ecomdy billing has to refund one.", createdAt: "2026-12-06T09:07:00Z" },
  { id: "n-2", conversationId: "c-23", agentId: "a-mai", text: "We have no TikTok contact to ask about suspensions, and our admin shows no reason. Ecomdy can ask TikTok directly.", createdAt: "2026-12-03T02:07:00Z" },
  { id: "n-3", conversationId: "c-24", agentId: "a-vy", text: "Reissuing past invoices needs billing access we don't have: they're locked for us. New invoices are already fixed.", createdAt: "2026-12-03T02:08:00Z" },
  { id: "n-4", conversationId: "c-25", agentId: "a-tuan", text: "We can't see the payment provider's side: the payment shows as authorised but never settled. Ecomdy can check with the provider.", createdAt: "2026-12-03T02:07:00Z" },
  { id: "n-6", conversationId: "c-28", agentId: "a-hoa", text: "Refunds need billing access we don't have, and we can't resend one. Ecomdy billing has to send it again.", createdAt: "2026-11-18T03:07:00Z" },
  { id: "n-7", conversationId: "c-28", agentId: "a-linh", text: "Resent via the payment provider to the card ending 4821.", createdAt: "2026-11-18T03:11:00Z" },
];

// ---------- Admin answer library ----------

export const savedReplies: SavedReply[] = [
  { id: "sr-1", scope: { side: "partner", partnerId: "pt-bright" }, title: "Ask for bank statement", body: "Could you send a screenshot of the bank statement line for this payment? Then I can trace it.", issueType: "payment", updatedAt: "2026-12-01T08:00:00Z" },
  { id: "sr-2", scope: { side: "partner", partnerId: "pt-bright" }, title: "Top-up arrived", body: "Good news: your top-up is now in your balance. Anything else I can help with?", issueType: "payment", updatedAt: "2026-12-01T08:00:00Z" },
  { id: "sr-3", scope: { side: "partner", partnerId: "pt-nova" }, title: "Add a teammate", body: "Go to Ad accounts → Members → Invite, and enter their email.", issueType: "ad_account", updatedAt: "2026-12-02T08:00:00Z" },
  { id: "sr-5", scope: { side: "partner", partnerId: "pt-bright" }, title: "Invoice with tax number", body: "Add your company's tax number in Billing → Company details. New invoices will show it; I can reissue this one for you.", issueType: "general", updatedAt: "2026-12-02T08:00:00Z" },
  { id: "sr-6", scope: { side: "partner", partnerId: "pt-bright" }, title: "Ask for the ad account ID", body: "Could you send me the ad account ID? You'll find it in Ads account → Settings.", issueType: "ad_account", updatedAt: "2026-11-28T08:00:00Z" },
  { id: "sr-4", scope: { side: "ecomdy" }, title: "Review sped up", body: "I've asked TikTok to speed up the review. I'll update you here within 1 business day.", issueType: "ad_account", updatedAt: "2026-12-03T08:00:00Z" },
];

export const botAnswers: BotAnswer[] = [
  { id: "ba-1", scope: { side: "ecomdy" }, question: "How long does a top-up take?", alsoMatches: ["top-up not showing", "when will my money arrive"], answer: "Card top-ups show straight away. Bank transfers usually take up to 2 hours on working days.", articleIds: ["art-1", "art-4"], issueType: "payment", active: true, timesUsed: 214, updatedAt: "2026-12-01T08:00:00Z" },
  { id: "ba-2", scope: { side: "ecomdy" }, question: "Why is my ad account under review?", alsoMatches: ["account in review", "can't spend yet"], answer: "New ad accounts are reviewed before they can spend. Reviews usually finish within 24 hours.", articleIds: ["art-2"], issueType: "ad_account", active: true, timesUsed: 96, updatedAt: "2026-11-30T08:00:00Z" },
  { id: "ba-3", scope: { side: "partner", partnerId: "pt-bright" }, question: "What are your support hours?", alsoMatches: ["when are you open"], answer: "Our team replies Monday to Friday, 9:00 to 17:00.", articleIds: [], issueType: "general", active: false, timesUsed: 12, updatedAt: "2026-11-25T08:00:00Z" },
  // Brightway's own chatbot answers (dates set relative to now at the bottom).
  { id: "ba-5", scope: { side: "partner", partnerId: "pt-bright" }, productId: "p-topup", question: "My bank transfer top-up isn't showing", alsoMatches: ["transfer missing", "money not in balance"], answer: "Bank transfers take 1–2 working days. Check you added the payment reference, then look in Balance → History.", articleIds: [], issueType: "payment", active: true, timesUsed: 58, updatedAt: "2026-11-20T08:00:00Z" },
  { id: "ba-6", scope: { side: "partner", partnerId: "pt-bright" }, productId: "p-billing", question: "How do I download an invoice?", alsoMatches: ["get my invoice", "receipt"], answer: "Go to Billing → Invoices and click Download next to the month you need.", articleIds: [], issueType: "general", active: true, timesUsed: 41, updatedAt: "2026-11-18T08:00:00Z" },
  { id: "ba-7", scope: { side: "partner", partnerId: "pt-bright" }, productId: "p-ads", question: "How do I rename my ad account?", alsoMatches: ["change account name"], answer: "Go to Ads account → Settings, click the name, type the new one and save.", articleIds: [], issueType: "ad_account", active: true, timesUsed: 3, updatedAt: "2026-10-10T08:00:00Z" },
  { id: "ba-8", scope: { side: "partner", partnerId: "pt-bright" }, productId: "p-topup", fromConversationId: "c-1", question: "My top-up isn't showing", alsoMatches: [], answer: "Your top-up may already be in your balance. Check Balance → History; if it's not there after 1 working day, reply here and we'll trace it.", articleIds: [], issueType: "payment", active: true, timesUsed: 9, updatedAt: "2026-12-05T02:10:00Z" },
  // Shared by the dev team: facts, read only for partners ("Technical answers").
  { id: "ba-9", scope: { side: "ecomdy" }, technical: true, question: "Can I change my ad account's time zone?", alsoMatches: ["wrong time zone"], answer: "No. The time zone is fixed when the ad account is created. To use another time zone, open a new ad account.", articleIds: [], issueType: "ad_account", active: true, timesUsed: 33, updatedAt: "2026-11-28T08:00:00Z" },
];

/** Questions customers keep asking. Items with botAnswerId null are gaps to fill. */
export const mostAsked: MostAskedItem[] = [
  { id: "ma-1", scope: { side: "ecomdy" }, question: "How long does a top-up take?", issueType: "payment", productId: "p-wl", timesAsked: 214, lastAskedAt: "2026-12-07T01:10:00Z", botAnswerId: "ba-1" },
  { id: "ma-2", scope: { side: "partner", partnerId: "pt-bright" }, question: "I was charged twice", issueType: "payment", productId: "p-billing", timesAsked: 37, timesThisWeek: 8, lastAskedAt: "2026-12-06T09:00:00Z", botAnswerId: null },
  { id: "ma-3", scope: { side: "partner", partnerId: "pt-nova" }, question: "How do I add a teammate to my ad account?", issueType: "ad_account", productId: "p-wl", timesAsked: 29, lastAskedAt: "2026-12-07T00:30:00Z", botAnswerId: null },
  // Brightway's customers. timesAsked = this month; timesThisWeek = the last 7 days (dates set relative to now below).
  { id: "ma-5", scope: { side: "partner", partnerId: "pt-bright" }, question: "My bank transfer top-up isn't showing", issueType: "payment", productId: "p-topup", timesAsked: 58, timesThisWeek: 14, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: "ba-5" },
  { id: "ma-6", scope: { side: "partner", partnerId: "pt-bright" }, question: "How do I download an invoice?", issueType: "general", productId: "p-billing", timesAsked: 41, timesThisWeek: 9, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: "ba-6" },
  { id: "ma-7", scope: { side: "partner", partnerId: "pt-bright" }, question: "Invoice without our tax number", issueType: "general", productId: "p-billing", timesAsked: 18, timesThisWeek: 6, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: null },
  { id: "ma-8", scope: { side: "partner", partnerId: "pt-bright" }, question: "Ads stopped after a card payment", issueType: "ad_account", productId: "p-ads", timesAsked: 15, timesThisWeek: 5, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: null },
  // Answered by the technical answer ba-9 ("Can I change my ad account's time zone?"), so not a gap.
  { id: "ma-9", scope: { side: "partner", partnerId: "pt-bright" }, question: "Change the ad account time zone", issueType: "ad_account", productId: "p-ads", timesAsked: 7, timesThisWeek: 3, lastAskedAt: "2026-12-07T01:00:00Z", botAnswerId: "ba-9" },
  { id: "ma-10", scope: { side: "partner", partnerId: "pt-bright" }, question: "My top-up isn't showing", issueType: "payment", productId: "p-topup", timesAsked: 9, timesThisWeek: 0, lastAskedAt: "2026-12-01T01:00:00Z", botAnswerId: "ba-8" },
  { id: "ma-4", scope: { side: "ecomdy" }, question: "Why is my ad account under review?", issueType: "ad_account", productId: "p-tta", timesAsked: 96, lastAskedAt: "2026-12-04T03:00:00Z", botAnswerId: "ba-2" },
  // Ecomdy's own customers: questions the chatbot couldn't answer this week (Ecomdy's Answer library banner).
  { id: "ma-11", scope: { side: "ecomdy" }, question: "How do I export an Ads Manager report?", issueType: "general", productId: "p-ads-manager", timesAsked: 12, timesThisWeek: 5, lastAskedAt: "2026-12-07T02:00:00Z", botAnswerId: null },
  { id: "ma-12", scope: { side: "ecomdy" }, question: "Can I change my Ecomdy Media plan mid-month?", issueType: "general", productId: "p-media", timesAsked: 8, timesThisWeek: 3, lastAskedAt: "2026-12-07T03:00:00Z", botAnswerId: null },
];

/** Proposed defaults (TO CONFIRM). Ecomdy's apply to its own customers and escalated ones. */
const defaultTargets = (scope: ReplyTimeTarget["scope"]): ReplyTimeTarget[] => [
  { scope, issueType: "payment", businessHours: 4 },
  { scope, issueType: "ad_account", businessHours: 8 },
  { scope, issueType: "general", businessHours: 8 },
  { scope, issueType: "pre_sales", businessHours: 8 },
  { scope, issueType: "account_blocked", businessHours: 24 },
];
export const replyTimeTargets: ReplyTimeTarget[] = [
  ...defaultTargets({ side: "ecomdy" }),
  ...defaultTargets({ side: "partner", partnerId: "pt-bright" }),
  ...defaultTargets({ side: "partner", partnerId: "pt-nova" }),
];

// ---------- Times relative to now ----------
// Open requests are moved so their reply-due badges look the same on any day you open the app
// (e.g. c-10 is always ~3 working hours late, never days). Everything in a request moves together,
// so the chat order and gaps stay the same. Recomputed on every page load.

/** Working hours for the reply clock: same as the fake api's (Mon–Fri 9:00–17:00, UTC+7, TO CONFIRM). */
const WORK = { startHour: 9, endHour: 17, utcOffsetHours: 7 };

/** The moment that is `hours` working hours before now. */
function businessHoursAgo(hours: number, now: Date = new Date()): Date {
  const shift = WORK.utcOffsetHours * 3600_000;
  let t = new Date(now.getTime() + shift); // "local" time via UTC fields
  let left = hours * 60;
  const at = (d: Date, h: number) => { const x = new Date(d); x.setUTCHours(h, 0, 0, 0); return x; };
  const isWeekend = (d: Date) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
  while (left > 0) {
    if (isWeekend(t) || t <= at(t, WORK.startHour)) { t = at(new Date(t.getTime() - 86400_000), WORK.endHour); continue; }
    if (t > at(t, WORK.endHour)) t = at(t, WORK.endHour);
    const used = Math.min((t.getTime() - at(t, WORK.startHour).getTime()) / 60000, left);
    t = new Date(t.getTime() - used * 60000);
    left -= used;
  }
  return new Date(t.getTime() - shift);
}

/** Moves every time in one request (messages, notes, escalation, appeal) so `anchor` lands at `to`. */
function moveRequest(id: ID, anchor: "lastCustomer" | "escalation" | "updated", to: Date) {
  const c = conversations.find((x) => x.id === id);
  if (!c) return;
  const from =
    anchor === "escalation" && c.escalation ? c.escalation.at
    : anchor === "lastCustomer" ? [...c.messages].reverse().find((m) => m.from === "customer")?.sentAt ?? c.createdAt
    : c.updatedAt;
  const delta = to.getTime() - new Date(from).getTime();
  const move = (iso: string) => new Date(new Date(iso).getTime() + delta).toISOString();
  c.createdAt = move(c.createdAt);
  c.updatedAt = move(c.updatedAt);
  c.messages.forEach((m) => { m.sentAt = move(m.sentAt); });
  if (c.escalation) c.escalation.at = move(c.escalation.at);
  appeals.filter((a) => a.conversationId === id).forEach((a) => {
    a.sentAt = move(a.sentAt);
    if (a.decidedAt) a.decidedAt = move(a.decidedAt);
  });
  internalNotes.filter((n) => n.conversationId === id).forEach((n) => { n.createdAt = move(n.createdAt); });
}

// Brightway's open work (targets: payment 4 h, ad account / general 8 h, appeals 24 h). Auto-escalate after 8 h late.
moveRequest("c-10", "lastCustomer", businessHoursAgo(4 + 3));  // Open, ~3 h late
moveRequest("c-12", "lastCustomer", businessHoursAgo(8 + 2));  // In progress, ~2 h late
moveRequest("c-11", "lastCustomer", businessHoursAgo(3));      // Open, due in ~5 h
moveRequest("c-8", "lastCustomer", businessHoursAgo(1));            // Customer wrote 1 h ago: due soon, not late
moveRequest("c-2", "escalation", businessHoursAgo(2));         // Escalated 2 h ago: due soon, not late
moveRequest("c-6", "updated", businessHoursAgo(2));            // Asked for info 2 h ago (clock paused)
moveRequest("c-13", "lastCustomer", businessHoursAgo(6));
moveRequest("c-15", "lastCustomer", businessHoursAgo(8 + 10));

// Ecomdy's own work (Ecomdy targets: payment 4 h, ad account / general / before buying 8 h).
moveRequest("c-16", "lastCustomer", businessHoursAgo(8 + 2));  // Open, ~2 h late
moveRequest("c-17", "lastCustomer", businessHoursAgo(2));      // Open (website), due in ~6 h
moveRequest("c-18", "lastCustomer", businessHoursAgo(3));      // Linh, due in ~5 h
moveRequest("c-19", "lastCustomer", businessHoursAgo(1));      // Minh, due in ~3 h
moveRequest("c-20", "updated", businessHoursAgo(2));           // Linh asked 2 h ago (clock paused)
moveRequest("c-21", "updated", businessHoursAgo(20));          // Solved a few days ago
moveRequest("c-22", "lastCustomer", businessHoursAgo(4));      // Appeal (Ecomdy Appeals, later)
moveRequest("c-3", "updated", businessHoursAgo(6));            // Linh replied, waiting to hear back

// Escalated to Ecomdy. Ecomdy's reply clock starts when it was escalated (targets: payment 4 h, ad account / general 8 h).
moveRequest("c-23", "escalation", businessHoursAgo(3));        // Brightway, escalated 3 h ago: Ecomdy due in ~5 h
moveRequest("c-24", "escalation", businessHoursAgo(7));        // Nova, escalated 7 h ago: Ecomdy due in ~1 h
moveRequest("c-25", "escalation", businessHoursAgo(6));        // Nova, escalated 6 h ago: Ecomdy ~2 h late

/** Auto-escalated: the customer waited past the team's target + 1 working day, then it went to Ecomdy. */
function autoEscalated(id: ID, teamTargetHours: number, lateHours: number, escalatedHoursAgo: number) {
  const c = conversations.find((x) => x.id === id);
  if (!c?.escalation) return;
  moveRequest(id, "lastCustomer", businessHoursAgo(escalatedHoursAgo + teamTargetHours + lateHours));
  c.escalation.at = businessHoursAgo(escalatedHoursAgo).toISOString();
}
autoEscalated("c-26", 8, 8.5, 2);   // Brightway: 8.5 h past its 8 h target, escalated 2 h ago: Ecomdy due in ~6 h
autoEscalated("c-27", 4, 9, 1);     // Nova: 9 h past its 4 h target, escalated 1 h ago: Ecomdy due in ~3 h // Open, ~10 h late: over the 8 h limit, auto-escalated      // Appeal, decide by in ~18 h

// Answer library: "last used" and "last asked" stay fresh on any day (ba-7 and ba-3 are the old ones).
const daysAgo = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();
const lastUsed: Record<ID, number> = { "ba-1": 0, "ba-2": 1, "ba-3": 45, "ba-5": 0, "ba-6": 2, "ba-7": 38, "ba-8": 6, "ba-9": 3 };
botAnswers.forEach((b) => { if (b.id in lastUsed) b.lastUsedAt = daysAgo(lastUsed[b.id]); });
mostAsked.forEach((m) => { if (m.scope.side === "partner") m.lastAskedAt = daysAgo(m.timesThisWeek ? 0 : 6); });
