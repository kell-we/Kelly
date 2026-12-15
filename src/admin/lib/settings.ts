/**
 * A6 Settings: this team's own rules. Each partner runs its own team, so the rules are theirs.
 *
 * Reply time per urgency lives in lib/urgencyRules (the one source for reply due: Sơn, urgency not time).
 * Kelly's api has nothing yet for invites, removals, pings or escalation rules, so those live here, in memory (they reset on refresh, like all fake data). lib/store reads the escalation rules.
 *
 * Ecomdy Settings (A7) uses the same page with its own set of rules: saving Ecomdy's pings never changes
 * a partner's. Ecomdy has no escalation rules (it can't escalate to itself). Invites stay on the inviter's team.
 */
import type { AdminViewer, Agent, ID } from "@shared/types";

// ---------- Pings and escalation ----------

/** No "late" / "almost late" pings: urgency comes from the urgency rules, not from time. */
export type PingKey = "newRequest" | "customerReplied" | "sentBack" | "escalatedIn";
type Side = AdminViewer["side"];

const commonPings: { key: PingKey; label: string; hint: string }[] = [
  { key: "newRequest", label: "New request", hint: "The chatbot passed a request to the team." },
  { key: "customerReplied", label: "Customer replied", hint: "The customer wrote again on a request." },
];

/** Partners hear when Ecomdy sends a request back; Ecomdy hears when a partner request arrives. */
export const pingLabelsFor = (side: Side): { key: PingKey; label: string; hint: string }[] => [
  ...commonPings,
  side === "ecomdy"
    ? { key: "escalatedIn", label: "Escalated request arrives", hint: "A partner escalated a request, or it went up automatically." }
    : { key: "sentBack", label: "Request escalated back", hint: "Ecomdy sent an escalated request back to the team." },
];

export interface Rules {
  pings: Record<PingKey, boolean>;
  pingWho: "owner" | "team";
  /** Auto-escalate to Ecomdy when a request is this many working hours late. */
  autoEscalate: boolean;
  autoEscalateHours: number;
  whoCanEscalate: "admins" | "everyone";
}

const allPingsOn: Record<PingKey, boolean> = { newRequest: true, customerReplied: true, sentBack: true, escalatedIn: true };

/** The partner set. The prototype has one for every partner; lib/store's auto-escalation reads it. */
let rules: Rules = {
  pings: { ...allPingsOn },
  pingWho: "owner",
  autoEscalate: true,
  autoEscalateHours: 8, // 1 working day
  whoCanEscalate: "admins", // Agents (like Mai) don't see Escalate until an admin changes it
};

/** Ecomdy's own set: only the pings are used (the escalation fields stay at their defaults). */
let ecomdyRules: Rules = { ...rules, pings: { ...allPingsOn } };

/** This side's rules. Without a side: the partner set (auto-escalation, Escalate button). */
export const getRules = (side: Side = "partner"): Rules => (side === "ecomdy" ? ecomdyRules : rules);
export function saveRules(next: Rules, side: Side = "partner") {
  const copy = { ...next, pings: { ...next.pings } };
  if (side === "ecomdy") ecomdyRules = copy; else rules = copy;
}

/** "1 working day" for 8, else "N working hours". */
export const lateLimitText = (hours: number) => (hours === 8 ? "1 working day" : hours === 1 ? "1 working hour" : `${hours} working hours`);

/** Escalate to Ecomdy: everyone, or only Admins (the rule from Settings). */
export const mayEscalate = (role: Agent["role"]) => rules.whoCanEscalate === "everyone" || role === "admin";

// ---------- Team (invites and removals until the api has them) ----------

const invited: Agent[] = [];
const removed = new Set<ID>();

/** The team as Settings shows it: the api's team, plus this team's local invites, minus removed people. */
export function teamWithLocal(team: Agent[], viewer: AdminViewer): Agent[] {
  const ours = invited.filter((a) => (viewer.side === "ecomdy" ? a.team === "ecomdy" : a.partnerId === viewer.partnerId));
  return [...team, ...ours].filter((a) => !removed.has(a.id));
}

/** Can own requests: joined and not removed. Invited people can't be assigned yet. */
export const isActiveMember = (a: Agent) => a.status !== "invited" && !removed.has(a.id);

/** Invites join the inviter's own team: a partner's, or Ecomdy's. */
export function addInvite(input: { email: string; role: "admin" | "agent" }, viewer: AdminViewer): Agent {
  const name = input.email.split("@")[0].split(/[._-]/)[0];
  const a: Agent = {
    id: `a-local-${invited.length + 1}`,
    firstName: name.charAt(0).toUpperCase() + name.slice(1),
    team: viewer.side === "ecomdy" ? "ecomdy" : "partner",
    partnerId: viewer.side === "partner" ? viewer.partnerId : null,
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
/** Which page has them: the wording of the "leave?" question differs (Chatbot settings: "Discard your changes?"). */
let unsavedOn: "settings" | "chatbot" = "settings";
export const hasUnsaved = () => unsaved;
export const unsavedPage = () => unsavedOn;
export function setUnsaved(value: boolean, page: "settings" | "chatbot" = "settings") {
  unsaved = value;
  if (value) unsavedOn = page;
}

// ---------- Chatbot settings (Chatbot knowledge → Chatbot settings tab) ----------

export const QUESTION_LIMIT_DEFAULT = 10;
export const QUESTION_LIMIT_MIN = 3;
export const QUESTION_LIMIT_MAX = 30;
/** Fixed, shown read only: customers see one name for the chatbot and the team, and it never says it's a bot or a person. */
export const BOT_DISPLAY_NAME = "Support team";

export type ChatbotTone = "friendly" | "professional";
export type HandOverKey = "asksForPerson" | "urgentRule" | "seemsUpset";
export type AskEmailWhen = "handover" | "start";

export const handOverLabels: { key: HandOverKey; label: string }[] = [
  { key: "asksForPerson", label: "The customer asks for a person" },
  { key: "urgentRule", label: "An Urgent rule matches" },
  { key: "seemsUpset", label: "The customer seems upset" },
];

export interface ChatbotSettings {
  // Conversation
  greeting: string;
  tone: ChatbotTone;
  replyInCustomerLanguage: boolean;
  // Handing over to your team
  /** How many questions a customer can ask in one chat before the chatbot hands the chat to the team. */
  questionLimit: number;
  handOverWhen: Record<HandOverKey, boolean>;
  outsideHoursMessage: string;
  // Policy
  onlyFromKnowledge: boolean;
  alwaysHandOverTopics: string[];
  // After the chat
  askRatingWhenSolved: boolean;
  askEmail: AskEmailWhen;
}

export const defaultChatbotSettings = (): ChatbotSettings => ({
  greeting: "Hi! How can we help today?",
  tone: "friendly",
  replyInCustomerLanguage: true,
  questionLimit: QUESTION_LIMIT_DEFAULT,
  handOverWhen: { asksForPerson: true, urgentRule: true, seemsUpset: true },
  outsideHoursMessage: "Our team replies Monday to Friday from 9:00. We'll answer you right here.",
  onlyFromKnowledge: true,
  alwaysHandOverTopics: ["Refunds", "Unblocking accounts", "Appeals"],
  askRatingWhenSolved: true,
  askEmail: "handover",
});

const copyChatbot = (c: ChatbotSettings): ChatbotSettings =>
  ({ ...c, handOverWhen: { ...c.handOverWhen }, alwaysHandOverTopics: [...c.alwaysHandOverTopics] });

/** One set per partner and one for Ecomdy: saving Brightway's never changes Nova's or Ecomdy's. */
const chatbotBySide = new Map<string, ChatbotSettings>();
const chatbotKey = (viewer: AdminViewer) => (viewer.side === "ecomdy" ? "ecomdy" : `partner:${viewer.partnerId}`);

export const getChatbotSettings = (viewer: AdminViewer): ChatbotSettings =>
  copyChatbot(chatbotBySide.get(chatbotKey(viewer)) ?? defaultChatbotSettings());

/** Field problems the form shows next to each field; empty when the settings can be saved. */
export function chatbotSettingsErrors(c: ChatbotSettings): Partial<Record<"greeting" | "questionLimit" | "outsideHoursMessage", string>> {
  const errors: Partial<Record<"greeting" | "questionLimit" | "outsideHoursMessage", string>> = {};
  if (!c.greeting.trim()) errors.greeting = "Write a greeting.";
  const n = c.questionLimit;
  if (!Number.isInteger(n) || n < QUESTION_LIMIT_MIN || n > QUESTION_LIMIT_MAX) {
    errors.questionLimit = `Enter a whole number from ${QUESTION_LIMIT_MIN} to ${QUESTION_LIMIT_MAX}.`;
  }
  if (!c.outsideHoursMessage.trim()) errors.outsideHoursMessage = "Write a message for outside working hours.";
  return errors;
}

/** Throws if a field is wrong (the form checks first, so this is a safety net). */
export function saveChatbotSettings(viewer: AdminViewer, next: ChatbotSettings): void {
  const first = Object.values(chatbotSettingsErrors(next))[0];
  if (first) throw new Error(first);
  chatbotBySide.set(chatbotKey(viewer), copyChatbot({
    ...next,
    greeting: next.greeting.trim(),
    outsideHoursMessage: next.outsideHoursMessage.trim(),
  }));
}
