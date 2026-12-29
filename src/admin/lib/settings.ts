/**
 * A6 Settings: the team's own rules.
 *
 * Reply time per urgency lives in lib/urgencyRules (the one source for reply due: Sơn, urgency not time).
 * Kelly's api has nothing yet for removed accounts, pings or chatbot settings, so those live here, in memory
 * (they reset on refresh, like all fake data).
 */
import type { Agent, ID } from "@shared/types";
import { me } from "./me";

/** Settings, urgency rules and chatbot settings are Ecomdy's. A partner account can't change them. */
export function checkEcomdy() {
  if (me.side !== "ecomdy") throw new Error("Only Ecomdy staff can change this.");
}

// ---------- Pings and auto-escalation ----------

/** No "late" / "almost late" pings: urgency comes from the urgency rules, not from time. */
export type PingKey = "newRequest" | "customerReplied";

export const pingLabels: { key: PingKey; label: string; hint: string }[] = [
  { key: "newRequest", label: "New request", hint: "The chatbot passed a request to the team." },
  { key: "customerReplied", label: "Customer replied", hint: "The customer wrote again on a request." },
];

export interface Rules {
  pings: Record<PingKey, boolean>;
  pingWho: "owner" | "team";
  /** Escalate a partner's request to Ecomdy when it's more than this many working hours late (lib/store). */
  autoEscalate: boolean;
  autoEscalateHours: number;
}

let rules: Rules = { pings: { newRequest: true, customerReplied: true }, pingWho: "owner", autoEscalate: false, autoEscalateHours: 8 };
export const getRules = (): Rules => rules;
export function saveRules(next: Rules) {
  checkEcomdy();
  rules = { ...next, pings: { ...next.pings } };
}

/** "1 working day" for 8, else "N working hours". */
export const lateLimitText = (hours: number) => (hours === 8 ? "1 working day" : hours === 1 ? "1 working hour" : `${hours} working hours`);

// ---------- Removed accounts (until the api has it) ----------

/** The person stays in the api's list, so their old messages keep their name. */
const removed = new Set<ID>();
export const isRemoved = (id: ID) => removed.has(id);
export const markRemoved = (id: ID) => { removed.add(id); };

/** Can sign in and own requests: not invited, not turned off, not removed. */
export const isActiveMember = (a: Agent) => (a.status ?? "active") === "active" && !removed.has(a.id);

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

let chatbot = defaultChatbotSettings();
export const getChatbotSettings = (): ChatbotSettings => copyChatbot(chatbot);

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
export function saveChatbotSettings(next: ChatbotSettings): void {
  checkEcomdy();
  const first = Object.values(chatbotSettingsErrors(next))[0];
  if (first) throw new Error(first);
  chatbot = copyChatbot({ ...next, greeting: next.greeting.trim(), outsideHoursMessage: next.outsideHoursMessage.trim() });
}
