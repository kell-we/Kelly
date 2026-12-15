/**
 * Extra fake data for each request (admin only), matched by request id.
 *
 * Why a separate file: the requests themselves live in src/shared (Kelly's customer side uses them too).
 * This file adds new fields next to them, matched by request id, without touching src/shared.
 *
 * The owner lives HERE (assignedTo + assignedBy), not in the shared assigneeId field: admin screens read it
 * through lib/owners (ownerOf), so every screen agrees. The shared field is left as it is for Kelly's side.
 *
 * Rules the data follows:
 * - customerEmail can be null (email is optional now). null always goes with emailStatus "none".
 * - rating.team only has a number when answeredBy is "team".
 * - ruleId links each request to the urgency rule it matched (urgency + reply time come from the rule).
 * - Not everyone rates, so many ratings are null.
 * - Partner data and Ecomdy's own data stay different (overviewStats is per side).
 * - Every request has an owner (assignedTo), always someone on the side handling it now:
 *   the partner's own staff, or Ecomdy staff for Ecomdy's customers and escalated partner requests. Never mixed.
 * - Owners were given by the auto-assign rule (lib/owners): urgent first, to the least busy person on that side.
 *   People who already replied in the chat keep their request.
 * - assignedBy "team leader" always comes with `reassign` (who, why, when). c-10 and c-19 show it.
 */
import type { ID } from "@shared/types";

/** "verified" = matches an account. "not_found" = no account with that email. "none" = no email given. */
export type EmailStatus = "verified" | "not_found" | "none";
/** Who has answered the customer so far. (Not "handledBy": that name already means partner vs Ecomdy.) */
export type AnsweredBy = "chatbot" | "team";
/** 1–5 stars, or null if the customer didn't rate. */
export type Stars = 1 | 2 | 3 | 4 | 5 | null;

/** "auto" = the auto-assign rule picked the owner. "team leader" = the side's team leader reassigned it. */
export type AssignedBy = "auto" | "team leader";

/** A team leader's reassignment: shown as "Reassigned by Hoa: reason" on Request detail. */
export interface Reassign {
  byAgentId: ID;
  reason: string;
  at: string;
}

export interface RequestInfo {
  customerEmail: string | null;
  emailStatus: EmailStatus;
  /**
   * The urgency rule the chatbot matched (lib/urgencyRules, the request's own side's rules).
   * Urgency and the reply deadline come from that rule, so they're never typed in here.
   */
  ruleId: ID;
  /** true = the chatbot has an answer for this question (the customer may still want a person). */
  chatbotCanAnswer: boolean;
  rating: { chatbot: Stars; team: Stars };
  answeredBy: AnsweredBy;
  /** The owner: a staff member's id on the side handling the request (shown by first name). Never empty. */
  assignedTo: ID;
  assignedBy: AssignedBy;
  /** Only when assignedBy is "team leader". */
  reassign?: Reassign;
}

export const requestInfo: Record<ID, RequestInfo> = {
  // ---------- Brightway Ads (partner) ----------
  "c-1": {
    customerEmail: "an.nguyen@example.com", emailStatus: "verified",
    ruleId: "ur-balance",
    chatbotCanAnswer: true, rating: { chatbot: 2, team: 5 }, answeredBy: "team",
    assignedTo: "a-hoa", assignedBy: "auto",
  },
  "c-28": {
    customerEmail: "an.nguyen@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: false, rating: { chatbot: 3, team: 5 }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-2": {
    customerEmail: "an.nguyen@example.com", emailStatus: "verified",
    ruleId: "ur-pay-failed",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  "c-5": {
    customerEmail: "chi.le@example.com", emailStatus: "verified",
    ruleId: "ur-blocked",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "chatbot",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  "c-6": {
    customerEmail: "dung.pham@example.com", emailStatus: "verified",
    ruleId: "ur-pay-failed",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-hoa", assignedBy: "auto",
  },
  "c-8": {
    customerEmail: "giang.ho@example.com", emailStatus: "verified",
    ruleId: "ur-pay-failed",
    chatbotCanAnswer: false, rating: { chatbot: 1, team: null }, answeredBy: "chatbot",
    assignedTo: "a-hoa", assignedBy: "auto",
  },
  "c-10": {
    customerEmail: "khanh.bui@example.com", emailStatus: "verified",
    ruleId: "ur-balance",
    chatbotCanAnswer: true, rating: { chatbot: 2, team: null }, answeredBy: "chatbot",
    assignedTo: "a-mai", assignedBy: "team leader",
    reassign: { byAgentId: "a-hoa", reason: "Mai knows the balance screens best.", at: "2026-12-03T02:10:00Z" },
  },
  "c-11": {
    customerEmail: "linh.mai@example.com", emailStatus: "not_found",
    ruleId: "ur-howto",
    chatbotCanAnswer: true, rating: { chatbot: 3, team: null }, answeredBy: "chatbot",
    assignedTo: "a-mai", assignedBy: "auto",
  },
  "c-12": {
    customerEmail: "nam.trinh@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "chatbot",
    assignedTo: "a-hoa", assignedBy: "auto",
  },
  "c-13": {
    customerEmail: "phuong.ly@example.com", emailStatus: "verified",
    ruleId: "ur-blocked",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "chatbot",
    assignedTo: "a-hoa", assignedBy: "auto",
  },
  "c-14": {
    customerEmail: "phuong.ly@example.com", emailStatus: "verified",
    ruleId: "ur-blocked",
    chatbotCanAnswer: false, rating: { chatbot: null, team: 2 }, answeredBy: "team",
    assignedTo: "a-hoa", assignedBy: "auto",
  },
  "c-15": {
    customerEmail: "quan.vu@example.com", emailStatus: "verified",
    ruleId: "ur-ads-stopped",
    chatbotCanAnswer: false, rating: { chatbot: 1, team: null }, answeredBy: "chatbot",
    assignedTo: "a-mai", assignedBy: "auto",
  },
  "c-23": {
    customerEmail: "duc.nguyen@example.com", emailStatus: "verified",
    ruleId: "ur-blocked",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-26": {
    customerEmail: "hanh.do@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: true, rating: { chatbot: 2, team: null }, answeredBy: "chatbot",
    assignedTo: "a-linh", assignedBy: "auto",
  },

  // Solved (this week: c-32–c-34, last week: c-35–c-38).
  "c-32": {
    customerEmail: "mai.ngo@example.com", emailStatus: "verified",
    ruleId: "ur-balance",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 5 }, answeredBy: "team",
    assignedTo: "a-hoa", assignedBy: "auto",
  },
  "c-33": {
    customerEmail: "tien.dang@example.com", emailStatus: "verified",
    ruleId: "ur-teammate",
    chatbotCanAnswer: true, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-mai", assignedBy: "auto",
  },
  "c-34": {
    customerEmail: "yen.phan@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 4 }, answeredBy: "team",
    assignedTo: "a-hoa", assignedBy: "auto",
  },
  "c-35": {
    customerEmail: "long.vu@example.com", emailStatus: "verified",
    ruleId: "ur-balance",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 5 }, answeredBy: "team",
    assignedTo: "a-mai", assignedBy: "auto",
  },
  "c-36": {
    customerEmail: "kim.tran@example.com", emailStatus: "verified",
    ruleId: "ur-howto",
    chatbotCanAnswer: true, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-hoa", assignedBy: "auto",
  },
  "c-37": {
    customerEmail: "hieu.le@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 4 }, answeredBy: "team",
    assignedTo: "a-mai", assignedBy: "auto",
  },
  "c-38": {
    customerEmail: "nga.bui@example.com", emailStatus: "verified",
    ruleId: "ur-pay-failed",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 5 }, answeredBy: "team",
    assignedTo: "a-hoa", assignedBy: "auto",
  },

  // ---------- Nova Growth (partner) ----------
  "c-7": {
    customerEmail: "em.vo@example.com", emailStatus: "verified",
    ruleId: "ur-teammate",
    chatbotCanAnswer: true, rating: { chatbot: null, team: null }, answeredBy: "chatbot",
    assignedTo: "a-vy", assignedBy: "auto",
  },
  "c-9": {
    customerEmail: "hai.do@example.com", emailStatus: "verified",
    ruleId: "ur-blocked",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "chatbot",
    assignedTo: "a-tuan", assignedBy: "auto",
  },
  "c-24": {
    customerEmail: "thao.pham@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-25": {
    customerEmail: "khoa.lam@example.com", emailStatus: "verified",
    ruleId: "ur-balance",
    chatbotCanAnswer: false, rating: { chatbot: 2, team: null }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-27": {
    customerEmail: "nhi.vu@example.com", emailStatus: "verified",
    ruleId: "ur-balance",
    chatbotCanAnswer: true, rating: { chatbot: null, team: null }, answeredBy: "chatbot",
    assignedTo: "a-minh", assignedBy: "auto",
  },

  // Solved (this week: c-44, last week: c-45).
  "c-44": {
    customerEmail: "son.mai@example.com", emailStatus: "verified",
    ruleId: "ur-balance",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 5 }, answeredBy: "team",
    assignedTo: "a-tuan", assignedBy: "auto",
  },
  "c-45": {
    customerEmail: "khang.ly@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 4 }, answeredBy: "team",
    assignedTo: "a-vy", assignedBy: "auto",
  },

  // ---------- Ecomdy's own customers ----------
  "c-3": {
    customerEmail: "binh.tran@example.com", emailStatus: "verified",
    ruleId: "ur-other",
    chatbotCanAnswer: false, rating: { chatbot: null, team: 4 }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-4": {
    customerEmail: null, emailStatus: "none",
    ruleId: "ur-howto",
    chatbotCanAnswer: true, rating: { chatbot: 4, team: null }, answeredBy: "chatbot",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  "c-16": {
    customerEmail: "tuan.vo@example.com", emailStatus: "verified",
    ruleId: "ur-other",
    chatbotCanAnswer: false, rating: { chatbot: 1, team: null }, answeredBy: "chatbot",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  "c-17": {
    customerEmail: null, emailStatus: "none",
    ruleId: "ur-howto",
    chatbotCanAnswer: true, rating: { chatbot: null, team: null }, answeredBy: "chatbot",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  "c-18": {
    customerEmail: "lan.huynh@example.com", emailStatus: "verified",
    ruleId: "ur-other",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-19": {
    customerEmail: "quoc.dang@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-minh", assignedBy: "team leader",
    reassign: { byAgentId: "a-linh", reason: "Minh handles bank refunds.", at: "2026-12-03T02:03:00Z" },
  },
  "c-20": {
    customerEmail: "my.tran@example.com", emailStatus: "verified",
    ruleId: "ur-other",
    chatbotCanAnswer: false, rating: { chatbot: 3, team: null }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-21": {
    customerEmail: "son.le@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: false, rating: { chatbot: null, team: 4 }, answeredBy: "team",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  "c-22": {
    customerEmail: "hung.pham@example.com", emailStatus: "verified",
    ruleId: "ur-blocked",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "chatbot",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  // Urgent and Low, so the Ecomdy Inbox's urgency sort shows all three groups.
  "c-29": {
    customerEmail: "vinh.cao@example.com", emailStatus: "verified",
    ruleId: "ur-ads-stopped",
    chatbotCanAnswer: false, rating: { chatbot: 2, team: null }, answeredBy: "chatbot",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-30": {
    customerEmail: "thu.ha@example.com", emailStatus: "verified",
    ruleId: "ur-pay-failed",
    chatbotCanAnswer: false, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  "c-31": {
    customerEmail: "bao.lam@example.com", emailStatus: "verified",
    ruleId: "ur-howto",
    chatbotCanAnswer: true, rating: { chatbot: 3, team: null }, answeredBy: "chatbot",
    assignedTo: "a-linh", assignedBy: "auto",
  },  // Solved (this week: c-39, c-40; last week: c-41–c-43).
  "c-39": {
    customerEmail: "duy.ho@example.com", emailStatus: "verified",
    ruleId: "ur-howto",
    chatbotCanAnswer: true, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-40": {
    customerEmail: "trang.do@example.com", emailStatus: "verified",
    ruleId: "ur-billing",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 4 }, answeredBy: "team",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  "c-41": {
    customerEmail: "phat.nguyen@example.com", emailStatus: "verified",
    ruleId: "ur-other",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 5 }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
  "c-42": {
    customerEmail: "ha.vo@example.com", emailStatus: "verified",
    ruleId: "ur-pay-failed",
    chatbotCanAnswer: true, rating: { chatbot: null, team: null }, answeredBy: "team",
    assignedTo: "a-minh", assignedBy: "auto",
  },
  "c-43": {
    customerEmail: "quynh.lam@example.com", emailStatus: "verified",
    ruleId: "ur-howto",
    chatbotCanAnswer: true, rating: { chatbot: null, team: 4 }, answeredBy: "team",
    assignedTo: "a-linh", assignedBy: "auto",
  },
};

/**
 * One team leader per side: the only person who can Reassign (Request detail), and named on Settings > Team.
 * Keys like StatsScope below: "ecomdy" or a partner id.
 */
export const teamLeaders: Record<"ecomdy" | ID, ID> = {
  ecomdy: "a-linh",
  "pt-bright": "a-hoa",
  "pt-nova": "a-tuan",
};

/** The extra fields for one request, or null if it has none (e.g. a new request made in the app). */
export const getRequestInfo = (id: ID): RequestInfo | null => requestInfo[id] ?? null;

// ---------- Ratings and "helped" (Overview rating card, Chatbot knowledge strip) ----------

/** How many ratings gave 5, 4, 3, 2 and 1 stars. */
export type StarBreakdown = Record<1 | 2 | 3 | 4 | 5, number>;

const STARS = [5, 4, 3, 2, 1] as const;
const ratedOf = (b: StarBreakdown) => STARS.reduce((n, s) => n + b[s], 0);
/** Average stars, one decimal, worked out from the breakdown (so the two always agree). null = nobody rated. */
const averageOf = (b: StarBreakdown) => {
  const rated = ratedOf(b);
  return rated ? Math.round((STARS.reduce((n, s) => n + s * b[s], 0) / rated) * 10) / 10 : null;
};

export interface SupportStats {
  /** Customers helped this month: requests this person solved (chatbot: chats it solved without a person). */
  helped: number;
  /** How many customers rated. Always the sum of starBreakdown, never more than helped. */
  ratedCount: number;
  starBreakdown: StarBreakdown;
  /** Average of the ratings customers gave (1–5, one decimal). null = nobody rated yet. */
  avgRating: number | null;
}

/** One support person's own numbers. Only that side's own staff (agent ids from the fake data). */
export interface PersonStats extends SupportStats {
  agentId: ID;
  /** First name, as the rest of the admin shows it. */
  name: string;
  /** Last month: average rating (one decimal) and requests solved. Rating null = no ratings last month. */
  lastMonthRating: number | null;
  lastMonthHelped: number;
}

/** Builds the numbers from the star breakdown. Throws if more people rated than were helped (bad fake data). */
function support(label: string, helped: number, starBreakdown: StarBreakdown): SupportStats {
  const ratedCount = ratedOf(starBreakdown);
  if (ratedCount > helped) throw new Error(`${label}: rated ${ratedCount} > helped ${helped}`);
  return { helped, ratedCount, starBreakdown, avgRating: averageOf(starBreakdown) };
}

function person(
  agentId: ID, name: string, helped: number, starBreakdown: StarBreakdown,
  lastMonthRating: number | null, lastMonthHelped: number,
): PersonStats {
  return { agentId, name, ...support(name, helped, starBreakdown), lastMonthRating, lastMonthHelped };
}

/**
 * Change from last month, one decimal (e.g. +0.2 or -0.2). null when either month has no ratings.
 * Works on the shown (rounded) numbers, so "4.6 vs 4.4" always says +0.2.
 */
export function ratingChange(p: PersonStats): number | null {
  if (p.avgRating === null || p.lastMonthRating === null) return null;
  return Math.round((p.avgRating - p.lastMonthRating) * 10) / 10;
}

export interface SideStats {
  /**
   * Chats the chatbot solved on its own this month. They never became requests, so they aren't in the
   * request list above: a monthly total with its own ratings (rating.chatbot on the requests above is from
   * customers it could NOT help, so those don't count here).
   */
  chatbot: SupportStats;
  /** Each support person on this side (active staff only). Always far fewer than the chatbot. */
  people: PersonStats[];
  period: "This month";
}

/** "ecomdy" = Ecomdy's own customers. Partners by partner id. Each side sees only its own numbers. */
export type StatsScope = "ecomdy" | ID;

/*
 * People: requests they solved this month (most aren't in the sample list; the solved ones that are:
 * Hoa c-32, c-34 · Mai c-33 · Linh c-39 · Minh c-40 · Tuan c-44). Ratings: the star breakdown, so the
 * average is always worked out, never typed. Hoa's one 2-star is c-14 (the kept block).
 */
export const sideStats: Record<StatsScope, SideStats> = {
  ecomdy: {
    // 110 rated → 4.1
    chatbot: support("Ecomdy chatbot", 286, { 5: 52, 4: 35, 3: 13, 2: 6, 1: 4 }),
    people: [
      // 31 rated → 4.5. Up from 4.3.
      person("a-linh", "Linh", 44, { 5: 20, 4: 8, 3: 2, 2: 1, 1: 0 }, 4.3, 39),
      // 22 rated → 4.2. Down from 4.4 (shows the red "−" case).
      person("a-minh", "Minh", 31, { 5: 11, 4: 7, 3: 2, 2: 1, 1: 1 }, 4.4, 35),
    ],
    period: "This month",
  },
  "pt-bright": {
    // 60 rated → 4.2
    chatbot: support("Brightway chatbot", 142, { 5: 30, 4: 17, 3: 8, 2: 3, 1: 2 }),
    people: [
      // 27 rated → 4.6. Up from 4.4.
      person("a-hoa", "Hoa", 38, { 5: 20, 4: 5, 3: 1, 2: 1, 1: 0 }, 4.4, 41),
      // 14 rated → 4.3. Same as last month (grey).
      person("a-mai", "Mai", 21, { 5: 6, 4: 6, 3: 2, 2: 0, 1: 0 }, 4.3, 19),
    ],
    period: "This month",
  },
  "pt-nova": {
    // 40 rated → 4.0
    chatbot: support("Nova chatbot", 96, { 5: 17, 4: 13, 3: 6, 2: 2, 1: 2 }),
    people: [
      // 18 rated → 4.3. Up from 4.1.
      person("a-tuan", "Tuan", 26, { 5: 9, 4: 6, 3: 2, 2: 1, 1: 0 }, 4.1, 24),
      // 11 rated → 4.0. Down from 4.2.
      person("a-vy", "Vy", 17, { 5: 4, 4: 4, 3: 2, 2: 1, 1: 0 }, 4.2, 20),
    ],
    period: "This month",
  },
};

/** Stats for one side: an Ecomdy viewer gets "ecomdy", a partner viewer gets its own partner id. */
export const getSideStats = (scope: StatsScope): SideStats | null => sideStats[scope] ?? null;

/** One person's own numbers on their side, or null (e.g. someone new with no numbers yet). */
export const getPersonStats = (scope: StatsScope, agentId: ID): PersonStats | null =>
  getSideStats(scope)?.people.find((p) => p.agentId === agentId) ?? null;

// ---------- "Last 7 days" chart (Overview): requests that aren't in the sample list ----------

/**
 * Extra requests per day for the Overview's "Last 7 days" chart, on top of the real ones counted from the list,
 * so no day is empty. Index 0 = 6 days ago … 6 = today.
 * Solved extras only count on days BEFORE this week's Monday: from Monday on, the chart's Solved bars must add up
 * to the "Solved this week" card, which only counts the requests in the list.
 */
export const chartExtras: Record<StatsScope, { new: number[]; solved: number[] }> = {
  ecomdy: { new: [4, 2, 3, 1, 5, 4, 2], solved: [3, 2, 1, 1, 4, 0, 0] },
  "pt-bright": { new: [3, 4, 2, 1, 2, 3, 2], solved: [2, 3, 2, 1, 1, 0, 0] },
  "pt-nova": { new: [2, 1, 2, 1, 1, 2, 1], solved: [1, 1, 1, 0, 1, 0, 0] },
};
