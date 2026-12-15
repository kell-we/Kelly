/**
 * A7c Common issues: problems across ALL partners (+ Ecomdy's own customers), as TOPICS AND COUNTS ONLY.
 *
 * Stand-in for an api the backend doesn't have yet (to ask Kelly: api.listCommonIssues).
 * The real one must count on the server, so no partner chat, email, staff name or request id ever reaches
 * Ecomdy's screen. This file follows the same rule: labels and numbers, nothing else.
 *
 * - requests: everyone's requests on the topic (partners + Ecomdy's own customers), Bel 8 Dec.
 * - partnersAsking: how many partners' customers asked. A number, never names. At most 2 (the fake data has 2 partners).
 * - botRate: share the chatbot answered without a person (0–1), shown as a % with a small bar.
 * - question: how a customer would ask it, written by us (never a customer's own words).
 * - product: a product NAME ("Top-up"), because each partner has its own copy of each product.
 */
import { api } from "@shared/api";
import type { IssueType } from "@shared/types";

export type Period = "week" | "month";
export const periods: { id: Period; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
];
export const isPeriod = (v: string | null): v is Period => v === "week" || v === "month";

interface Counts { requests: number; partnersAsking: number; botRate: number }

export interface CommonIssue {
  id: string;
  topic: string;
  /** A real customer question on this topic: the "Customer asks" pre-fill in Add to Chatbot knowledge. */
  question: string;
  product: string;
  issueType: IssueType | null;
  week: Counts;
  month: Counts;
}

const issues: CommonIssue[] = [
  { id: "ci-1", topic: "Bank transfer top-up not showing", question: "Why isn't my bank transfer top-up showing?", product: "Top-up", issueType: "payment",
    week: { requests: 31, partnersAsking: 2, botRate: 0.55 }, month: { requests: 118, partnersAsking: 2, botRate: 0.6 } },
  { id: "ci-2", topic: "Invoice download", question: "Where can I download my invoice?", product: "Billing", issueType: "general",
    week: { requests: 22, partnersAsking: 2, botRate: 0.85 }, month: { requests: 90, partnersAsking: 2, botRate: 0.82 } },
  { id: "ci-3", topic: "Ad account under review", question: "Why is my ad account under review?", product: "Ads account", issueType: "ad_account",
    week: { requests: 19, partnersAsking: 0, botRate: 0.74 }, month: { requests: 71, partnersAsking: 0, botRate: 0.72 } },
  { id: "ci-4", topic: "Ad account suspended, no reason shown", question: "Why was my ad account suspended?", product: "Ads account", issueType: "ad_account",
    week: { requests: 15, partnersAsking: 1, botRate: 0.2 }, month: { requests: 52, partnersAsking: 1, botRate: 0.18 } },
  { id: "ci-5", topic: "Card top-up declined", question: "Why was my card top-up declined?", product: "Top-up", issueType: "payment",
    week: { requests: 14, partnersAsking: 2, botRate: 0.4 }, month: { requests: 49, partnersAsking: 2, botRate: 0.45 } },
  // Billing, like c-2 (the request it comes from is a Billing one).
  { id: "ci-6", topic: "Charged twice for a top-up", question: "Why was I charged twice for one top-up?", product: "Billing", issueType: "payment",
    week: { requests: 12, partnersAsking: 2, botRate: 0.15 }, month: { requests: 46, partnersAsking: 2, botRate: 0.2 } },
  { id: "ci-7", topic: "Invoice missing tax number", question: "Why is my tax number missing from my invoice?", product: "Billing", issueType: "general",
    week: { requests: 9, partnersAsking: 1, botRate: 0.1 }, month: { requests: 27, partnersAsking: 2, botRate: 0.12 } },
  { id: "ci-8", topic: "Ads stopped after a card payment", question: "Why did my ads stop after I paid by card?", product: "Ads account", issueType: "ad_account",
    week: { requests: 8, partnersAsking: 1, botRate: 0.5 }, month: { requests: 33, partnersAsking: 1, botRate: 0.48 } },
  { id: "ci-9", topic: "Billing address change", question: "How do I change my billing address?", product: "Billing", issueType: "general",
    week: { requests: 0, partnersAsking: 0, botRate: 0 }, month: { requests: 11, partnersAsking: 1, botRate: 0.9 } },
];

export interface CommonIssuesData {
  issues: (Omit<CommonIssue, "week" | "month"> & Counts)[];
  /** Product names that have anything in this period (the Product filter). */
  productNames: string[];
}

/**
 * One period's numbers. Goes through the fake api once (api.listProducts), so api.dev.setDelay / failNext
 * show the loading and error states like every other screen.
 */
export async function loadCommonIssues(period: Period): Promise<CommonIssuesData> {
  await api.listProducts();
  const rows = issues
    .map(({ week, month, ...rest }) => ({ ...rest, ...(period === "week" ? week : month) }))
    .filter((r) => r.requests > 0);
  const productNames = [...new Set(rows.map((r) => r.product))].sort((a, b) => a.localeCompare(b));
  return { issues: rows, productNames };
}
