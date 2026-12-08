/**
 * A6 Settings: this team's own rules. Each partner runs its own team, so the rules are theirs.
 *
 * Reply-time targets live in the fake api (updateReplyTimeTarget), so the Inbox and Request detail
 * read them. Kelly's api has nothing yet for invites, removals, pings or escalation rules, so those
 * live here, in memory (they reset on refresh, like all fake data). lib/store reads the escalation rules.
 */
import type { Agent, ID, IssueType } from "@shared/types";

// ---------- Reply-time topics ----------

/** The api sets reply times per issue type; these are the names the team sees. */
export const replyTopics: { issueType: IssueType; label: string; example: string }[] = [
  { issueType: "payment", label: "Payment & top-up", example: "2" },
  { issueType: "ad_account", label: "Ads account", example: "4" },
  { issueType: "general", label: "General & billing", example: "4" },
  { issueType: "pre_sales", label: "Before buying", example: "4" },
  { issueType: "account_blocked", label: "Appeals", example: "24" },
];

// ---------- Pings and escalation ----------

export type PingKey = "newRequest" | "almostLate" | "late" | "customerReplied" | "sentBack";

export const pingLabels: { key: PingKey; label: string; hint: string }[] = [
  { key: "newRequest", label: "New request", hint: "The chatbot passed a request to the team." },
  { key: "almostLate", label: "Almost late", hint: "1 working hour before the reply is due." },
  { key: "late", label: "Late", hint: "The reply is past its due time." },
  { key: "customerReplied", label: "Customer replied", hint: "The customer wrote again on a request." },
  { key: "sentBack", label: "Request escalated back", hint: "Ecomdy sent an escalated request back to the team." },
];

export interface Rules {
  pings: Record<PingKey, boolean>;
  pingWho: "owner" | "team";
  /** Auto-escalate to Ecomdy when a request is this many working hours late. */
  autoEscalate: boolean;
  autoEscalateHours: number;
  whoCanEscalate: "admins" | "everyone";
}

let rules: Rules = {
  pings: { newRequest: true, almostLate: true, late: true, customerReplied: true, sentBack: true },
  pingWho: "owner",
  autoEscalate: true,
  autoEscalateHours: 8, // 1 working day
  whoCanEscalate: "everyone",
};

export const getRules = (): Rules => rules;
export function saveRules(next: Rules) {
  rules = { ...next, pings: { ...next.pings } };
}

/** "1 working day" for 8, else "N working hours". */
export const lateLimitText = (hours: number) => (hours === 8 ? "1 working day" : hours === 1 ? "1 working hour" : `${hours} working hours`);

/** Escalate to Ecomdy: everyone, or only Admins (the rule from Settings). */
export const mayEscalate = (role: Agent["role"]) => rules.whoCanEscalate === "everyone" || role === "admin";

// ---------- Team (invites and removals until the api has them) ----------

const invited: Agent[] = [];
const removed = new Set<ID>();

/** The team as Settings shows it: the api's team, plus local invites, minus removed people. */
export function teamWithLocal(team: Agent[]): Agent[] {
  return [...team, ...invited].filter((a) => !removed.has(a.id));
}

/** Can own requests: joined and not removed. Invited people can't be assigned yet. */
export const isActiveMember = (a: Agent) => a.status !== "invited" && !removed.has(a.id);

export function addInvite(input: { email: string; role: "admin" | "agent" }, partnerId: ID): Agent {
  const name = input.email.split("@")[0].split(/[._-]/)[0];
  const a: Agent = {
    id: `a-local-${invited.length + 1}`,
    firstName: name.charAt(0).toUpperCase() + name.slice(1),
    team: "partner",
    partnerId,
    email: input.email,
    role: input.role,
    status: "invited",
  };
  invited.push(a);
  return a;
}

/** Removed in Settings: can't sign in any more. */
export const isRemoved = (id: ID) => removed.has(id);

export function markRemoved(id: ID) {
  removed.add(id);
}

// ---------- Unsaved changes (the layout asks before leaving) ----------

let unsaved = false;
export const hasUnsaved = () => unsaved;
export function setUnsaved(value: boolean) {
  unsaved = value;
}
