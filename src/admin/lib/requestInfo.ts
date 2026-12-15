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
  // Mai escalated it the same day (see chatFixes below), so Ecomdy owns it: auto-assigned to Minh.
  "c-15": {
    customerEmail: "quan.vu@example.com", emailStatus: "verified",
    ruleId: "ur-ads-stopped",
    chatbotCanAnswer: false, rating: { chatbot: 1, team: null }, answeredBy: "chatbot",
    assignedTo: "a-minh", assignedBy: "auto",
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

// ---------- Chat wording and times (admin copy) ----------
/*
 * The chats themselves live in src/shared (Kelly's side). The admin shows them with the changes below
 * (lib/adminApi applies them to every request the admin reads). Kelly's customer chat is not changed.
 *
 * Wording: the chatbot sounds like a friendly support person. It says sorry / thanks, asks a question,
 * and names a real team where it fits. It never says it's a bot or that "a person" / "the team" will take over.
 * Bubbles that only announced the handover are removed (null): the "Passed to the team" divider shows it.
 * Admins still see the bot icon and the "Chatbot" label on these messages.
 */

/** New text for a message, by message id. null = removed from the chat. */
export const chatText: Record<ID, string | null> = {
  // ---------- Brightway Ads ----------
  "m-2": "Sorry your top-up isn't showing yet! Card top-ups show straight away, but bank transfers can take up to 1 working day. Could you check Balance → History and let me know if it's there?",
  "m-30": null,
  "m-114": "Sorry about that! When a refund goes to an expired card, it usually comes back to us within 5 working days, and our billing team sends it again. When was the refund sent?",
  "m-116": null,
  "m-5": "Sorry about the double charge! A second charge is often a pending hold that drops off in 3–5 working days. Could you check Balance → History and tell me if both went through?",
  "m-32": null,
  "m-43": "Sorry for the trouble! Your account was blocked because the payment method didn't match the account owner. If the card is yours, could you send proof, like a business registration or a bank statement? Our accounts team will review it.",
  "m-12": null,
  "m-14": "Sorry about that! When a card top-up fails, your bank usually returns the money within 3–5 working days. When did the payment leave your account?",
  "m-34": null,
  "m-19": "Sorry about that! Banks often decline online or overseas payments. Could you ask your bank to allow them, or try another card, and let me know how it goes?",
  "m-36": null,
  "m-23": "Thanks for letting us know! Bank transfers take 1–2 working days to show up. Did you add the payment reference to the transfer?",
  "m-38": null,
  "m-25": "Good question! The time zone is set when the ad account is created, and you can see it in Ads account → Settings. Do you want to change it, or just check it?",
  "m-40": null,
  "m-27": "Happy to help! You can download invoices in Billing → Invoices, and they use the company details on your account. Does your invoice show your tax number?",
  "m-42": null,
  // c-15 (Bel, 15 Dec): times in chatFixes.
  "m-55": "Sorry about that! Ads can pause for a bit while a payment is being checked. It usually clears within an hour. Can you let me know if they're still off after that?",
  "m-56": "They've been off for 3 hours now. I really need them running.",
  "m-57": "Thanks for waiting, that's longer than it should take. I'm checking this with our payments team now, and we'll update you right here.",
  "m-46": "Sorry for the trouble! Your account was blocked on 2 Dec because ad spend didn't match your top-ups. If this is a mistake, could you send proof, like a full card statement with your name on it? Our accounts team will review it.",
  "m-48": null,
  "m-50": "Sorry for the trouble! Your account was blocked because ad spend didn't match your top-ups. If this is a mistake, could you send proof that the card is yours? Our accounts team will review it.",
  "m-52": null,
  "m-88": "Sorry, that's stressful! Suspensions usually come with an email from TikTok. Could you check your inbox and spam folder for the reason?",
  "m-90": null,
  "m-103": "Sorry about that! Could you try another browser, or download it from Billing → Invoices on a computer? Let me know if the error is still there.",
  "m-105": null,
  // Solved
  "m-134": "Sorry about that! Top-ups show the amount after fees, and Balance → History lists each fee. Does a fee explain the difference?",
  "m-136": null,
  "m-140": "Happy to help! Go to Ad account → Members → Invite, and enter their email. Did the invite go through?",
  "m-142": null,
  "m-146": "Sure! You can download invoices in Billing → Invoices. Can you find last month's there?",
  "m-148": null,
  "m-152": "Sorry for the wait! Bank transfers can take up to 1 working day to show up. Could you check Balance → History and let me know if it's there?",
  "m-154": null,
  "m-158": "Happy to help! Open Ad account → Settings → Name. Did that work?",
  "m-160": null,
  "m-164": "Sure! Receipts are in Balance → History: open the top-up and choose Receipt. Can you find it there?",
  "m-166": null,
  "m-170": "Sorry about that! A failed top-up is often a card limit. Could you try a smaller amount or another card, and let me know if it works?",
  "m-172": null,

  // ---------- Nova Growth ----------
  "m-17": null,
  "m-21": null,
  "m-93": "Thanks for letting us know! You can update your company name in Billing → Company details, and new invoices will use it. Do you need older invoices changed too?",
  "m-95": null,
  "m-98": "Sorry for the wait! Card top-ups usually clear within 1 hour, but bank checks can take up to 1 working day. When did you make the top-up?",
  "m-100": null,
  "m-107": "Thanks for letting us know! Bank transfers take 1–2 working days to show up. Did you add the payment reference to the transfer?",
  "m-109": null,
  // Solved
  "m-206": "Sorry for the wait! Card top-ups show straight away, but bank transfers can take up to 1 working day. Could you check Balance → History and let me know if it's there?",
  "m-208": null,
  "m-212": "Sure! You can change billing details in Billing → Details. Did that work?",
  "m-214": null,

  // ---------- Ecomdy's own customers ----------
  "m-7": null,
  "m-10": "Thanks for asking! This short guide helps you pick where to start. What are you selling, so I can point you to the right service?",
  "m-59": "Sorry, that sounds frustrating! Could you clear your browser cookies, then sign in again? Private windows can also log you out. Does it still happen after that?",
  "m-61": null,
  "m-63": "Congrats on your new shop! Most new shops start with Ads Manager, and you can compare plans on our Pricing page. What budget do you have in mind?",
  "m-65": null,
  "m-67": "Sorry your report didn't arrive! Reports go out every Monday by 10:00. Could you check your spam folder, or look for it in Reports?",
  "m-69": null,
  "m-71": "Sorry to see you go! Unused balance can be refunded to the card you paid with, and it takes 5–10 working days. Did you pay by card?",
  "m-73": null,
  "m-75": "Thanks for checking! Is the purchase event on your order-confirmation page? Our setup guide shows how to add it.",
  "m-77": null,
  "m-80": "Thanks for letting us know! You can change it in Billing → Company details, and new invoices will use the new address. Can you open that page?",
  "m-82": null,
  "m-86": null,
  "m-121": "Sorry about that! Ads can pause for a bit while a new top-up is checked. They usually start again within a few minutes. Can you let me know if they're still off after that?",
  "m-123": null,
  "m-125": "Sorry about the double charge! A second charge is often a hold that drops off in 3–5 working days. Could you check Billing → History and tell me if both went through?",
  "m-127": null,
  "m-130": "Happy to help! Open Reports, pick the campaign, then choose Download. Can you see the Download button?",
  "m-132": null,
  // Solved
  "m-176": "Happy to help! Open the campaign and choose More → Duplicate. Did that work?",
  "m-178": null,
  "m-182": "Thanks for letting us know! You can change the billing email in Billing → Details. Did that fix it?",
  "m-184": null,
  "m-188": "Thanks for letting us know! Report currency follows your account settings. Could you check the currency there?",
  "m-190": null,
  "m-194": "Sorry about that! A failed payment is usually refunded by your bank in 3–5 working days. Could you check with your bank and let me know?",
  "m-196": null,
  "m-200": "Happy to help! Open Billing → Payment methods → Add card. Did that work?",
  "m-202": null,
};

/**
 * Times that didn't match the chat, fixed here. Each request is either:
 * - `at`: fixed times (ISO), or
 * - `anchor` + `minutes`: minutes from the anchor, which keeps the time the data gives it
 *   (a message id, or "escalation"). The data moves open requests relative to today, so the anchor keeps
 *   the reply-due badges as they were; only the gaps in the chat change.
 * `escalation`: the escalation step's time (same ways) and, if it changed, who made it and the note.
 * Only applied while the escalation is still the one from the data (not after a Send back in this session).
 */
export interface ChatFix {
  at?: Record<ID, string>;
  anchor?: ID | "escalation";
  minutes?: Record<ID, number>;
  escalation?: {
    /** The note the data has, to recognise the step (the fix applies only to that one). */
    dataNote: string;
    at?: string;
    minutes?: number;
    agentId?: ID;
    note?: string;
  };
  /** Partner escalations that happened before the prototype opens (lib/adminApi makes them once, as this person). */
  escalateAs?: ID;
}

/** Mai's note on c-15 (Partner escalated). */
export const C15_ESCALATION_NOTE = "Ads still paused 3 hours after the card payment went through. We can't see the payment check on our side: needs Ecomdy's payments team.";

export const chatFixes: Record<ID, ChatFix> = {
  // Bel, 15 Dec: Thu 10 Dec, UTC+7. Customer 3:20 PM, chatbot 3:21, customer 6:25 ("3 hours"), chatbot 6:26.
  // Mai escalated it at 6:40 PM, the same day (urgent), and it was auto-assigned to Minh.
  "c-15": {
    at: {
      "m-54": "2026-12-10T08:20:00Z",
      "m-55": "2026-12-10T08:21:00Z",
      "m-56": "2026-12-10T11:25:00Z",
      "m-57": "2026-12-10T11:26:00Z",
    },
    escalation: { dataNote: C15_ESCALATION_NOTE, at: "2026-12-10T11:40:00Z" },
    escalateAs: "a-mai",
  },
  // Urgent. Was: the customer checked with their bank 2 minutes after the chatbot's answer, and the send-back
  // was dated a day after the chat (in the future). Now: the bank call takes 45 minutes, sent back 40 minutes after.
  "c-8": {
    anchor: "m-35",
    minutes: { "m-18": -45, "m-19": -44 },
    escalation: { dataNote: "Not a billing problem: the customer needs to re-verify their card in your portal.", minutes: 40 },
  },
  // Urgent. Was: "It's been over an hour" 2 minutes after the chatbot said "a few minutes". Now: 1 hour later.
  "c-29": {
    anchor: "m-122",
    minutes: { "m-120": -65, "m-121": -64 },
  },
  // Urgent (balance). Was: auto-escalated as late, a working day after the customer wrote. An urgent request
  // can't wait that long, so Tuan escalated it 10 minutes after the customer (Ecomdy's clock is kept: anchor).
  "c-27": {
    anchor: "escalation",
    minutes: { "m-106": -15, "m-107": -13, "m-108": -10 },
    escalation: {
      dataNote: "Auto: late",
      agentId: "a-tuan",
      note: "The transfer has the right reference but isn't in the balance. We can't see the bank side: needs Ecomdy payments to check.",
    },
  },
};

/**
 * Team leader reassigns: minutes after the chatbot handed the request over (the `at` above is only a fallback).
 * Was: dated 3 Dec while the requests are moved to this week, so the reassign came before the request.
 * c-19: before Minh's first reply.
 */
export const reassignMinutesAfterHandover: Record<ID, number> = { "c-10": 6, "c-19": 1 };
