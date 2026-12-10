/**
 * A7c Common issues: problems across ALL partners (+ Ecomdy's own customers), as TOPICS AND COUNTS ONLY.
 *
 * Stand-in for an api the backend doesn't have yet (to ask Kelly: api.listCommonIssues / api.listMissedTopics).
 * The real one must count on the server, so no partner chat, email, staff name or request id ever reaches
 * Ecomdy's screen. This file follows the same rule: labels and numbers, nothing else.
 *
 * - requests: everyone's requests on the topic (partners + Ecomdy's own customers), Bel 8 Dec.
 * - partnersAsking: how many partners' customers asked. A number, never names. At most 2 (the fake data has 2 partners).
 * - botRate: share the chatbot answered without a person (0–1) → Mostly / Sometimes / Rarely.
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
  product: string;
  issueType: IssueType | null;
  week: Counts;
  month: Counts;
}

export interface MissedTopic {
  id: string;
  topic: string;
  product: string;
  issueType: IssueType | null;
  week: number;
  month: number;
}

export type BotLevel = "mostly" | "sometimes" | "rarely";
export const botLevelLabel: Record<BotLevel, string> = { mostly: "Mostly", sometimes: "Sometimes", rarely: "Rarely" };
/** Mostly = 70% or more, Sometimes = 30–69%, Rarely = under 30%. */
export const botLevel = (rate: number): BotLevel => (rate >= 0.7 ? "mostly" : rate >= 0.3 ? "sometimes" : "rarely");

const issues: CommonIssue[] = [
  { id: "ci-1", topic: "Bank transfer top-up not showing", product: "Top-up", issueType: "payment",
    week: { requests: 31, partnersAsking: 2, botRate: 0.55 }, month: { requests: 118, partnersAsking: 2, botRate: 0.6 } },
  { id: "ci-2", topic: "Invoice download", product: "Billing", issueType: "general",
    week: { requests: 22, partnersAsking: 2, botRate: 0.85 }, month: { requests: 90, partnersAsking: 2, botRate: 0.82 } },
  { id: "ci-3", topic: "Ad account under review", product: "TikTok Ads agency account", issueType: "ad_account",
    week: { requests: 19, partnersAsking: 0, botRate: 0.74 }, month: { requests: 71, partnersAsking: 0, botRate: 0.72 } },
  { id: "ci-4", topic: "Ad account suspended, no reason shown", product: "Ads account", issueType: "ad_account",
    week: { requests: 15, partnersAsking: 1, botRate: 0.2 }, month: { requests: 52, partnersAsking: 1, botRate: 0.18 } },
  { id: "ci-5", topic: "Card top-up declined", product: "Top-up", issueType: "payment",
    week: { requests: 14, partnersAsking: 2, botRate: 0.4 }, month: { requests: 49, partnersAsking: 2, botRate: 0.45 } },
  // Billing, like c-2 (the request it comes from is a Billing one).
  { id: "ci-6", topic: "Charged twice for a top-up", product: "Billing", issueType: "payment",
    week: { requests: 12, partnersAsking: 2, botRate: 0.15 }, month: { requests: 46, partnersAsking: 2, botRate: 0.2 } },
  { id: "ci-7", topic: "Invoice missing tax number", product: "Billing", issueType: "general",
    week: { requests: 9, partnersAsking: 1, botRate: 0.1 }, month: { requests: 27, partnersAsking: 2, botRate: 0.12 } },
  { id: "ci-8", topic: "Ads stopped after a card payment", product: "Ads account", issueType: "ad_account",
    week: { requests: 8, partnersAsking: 1, botRate: 0.5 }, month: { requests: 33, partnersAsking: 1, botRate: 0.48 } },
  { id: "ci-9", topic: "Billing address change", product: "Billing", issueType: "general",
    week: { requests: 0, partnersAsking: 0, botRate: 0 }, month: { requests: 11, partnersAsking: 1, botRate: 0.9 } },
];

const missed: MissedTopic[] = [
  { id: "mt-1", topic: "Invoice missing tax number", product: "Billing", issueType: "general", week: 6, month: 18 },
  { id: "mt-2", topic: "Move balance between ad accounts", product: "Ads account", issueType: "ad_account", week: 5, month: 9 },
  { id: "mt-3", topic: "Refund to a closed card", product: "Top-up", issueType: "payment", week: 4, month: 11 },
  // Not "time zone": the dev team already has a technical answer for it (data must agree with itself).
  { id: "mt-4", topic: "Spending limit on a new ad account", product: "Ads account", issueType: "ad_account", week: 3, month: 7 },
  { id: "mt-5", topic: "Ads Manager report export", product: "Ads Manager", issueType: "general", week: 0, month: 4 },
];

/** Missed topics that got a technical answer in this session: they leave the box (in memory, like the fake api). */
const answered = new Set<string>();
export const markAnswered = (missedId: string) => { answered.add(missedId); };

export interface CommonIssuesData {
  issues: (Omit<CommonIssue, "week" | "month"> & Counts)[];
  missed: (Omit<MissedTopic, "week" | "month"> & { count: number })[];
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
  const gaps = missed
    .filter((m) => !answered.has(m.id))
    .map(({ week, month, ...rest }) => ({ ...rest, count: period === "week" ? week : month }))
    .filter((m) => m.count > 0);
  const productNames = [...new Set([...rows, ...gaps].map((r) => r.product))].sort((a, b) => a.localeCompare(b));
  return { issues: rows, missed: gaps, productNames };
}
