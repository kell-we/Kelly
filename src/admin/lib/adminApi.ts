/**
 * The fake api as the admin sees it. Every admin file imports `api` from here, not from @shared/api.
 *
 * Why: the chats live in src/shared (Kelly's side, also used by the customer chat). The admin shows them with
 * its own wording and time fixes (lib/requestInfo: chatText, chatFixes) without changing src/shared:
 * - every request the api returns gets the admin copy (adminChat), so the Inbox, Request detail, Overview,
 *   notifications and activity all read the same chat;
 * - partner escalations that happened before the prototype opens (c-15) are made once, before any read,
 *   so the api agrees about who handles the request;
 * - team leader reassigns are dated from the chat (requestInfo.reassignMinutesAfterHandover);
 * - requests with no email given (requestInfo emailStatus "none") get an empty email.
 * Everything else is the shared api, unchanged.
 */
import { api as shared } from "@shared/api";
import type { AdminViewer, Conversation, ID, Message } from "@shared/types";
import { chatFixes, chatText, requestInfo, reassignMinutesAfterHandover, C15_ESCALATION_NOTE } from "./requestInfo";
import { ownerOf, setOwner } from "./owners";

export * from "@shared/api";

const MIN = 60_000;
const plus = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * MIN).toISOString();
const latest = (times: string[]) => times.reduce((a, b) => (b > a ? b : a), "");

/** The moment the chatbot handed it over: the last message before the first staff reply. */
export function handoverAt(c: Conversation): string {
  const firstStaff = c.messages.findIndex((m) => m.from === "team");
  const before = firstStaff === -1 ? c.messages : c.messages.slice(0, firstStaff);
  return before.at(-1)?.sentAt ?? c.createdAt;
}

/** One request with the admin's wording and time fixes. Messages added in this session are left as they are. */
export function adminChat(c: Conversation): Conversation {
  const fix = chatFixes[c.id];
  const touched = fix || c.messages.some((m) => m.id in chatText);
  if (!touched) return c;

  const dataLatest = latest([...c.messages.map((m) => m.sentAt), c.escalation?.at ?? ""]);
  // Same escalation step as the data's (not a Send back or a new escalation made in this session).
  const sameStep = Boolean(fix?.escalation && c.escalation?.note === fix.escalation.dataNote);

  const anchorAt = !fix?.anchor ? null
    : fix.anchor === "escalation" ? (sameStep ? c.escalation!.at : null)
    : c.messages.find((m) => m.id === fix.anchor)?.sentAt ?? null;

  const timeOf = (m: Message): string =>
    fix?.at?.[m.id] ?? (anchorAt && fix?.minutes?.[m.id] !== undefined ? plus(anchorAt, fix.minutes[m.id]) : m.sentAt);

  const messages = c.messages
    .filter((m) => chatText[m.id] !== null)
    .map((m) => {
      const text = chatText[m.id];
      const sentAt = timeOf(m);
      return text === undefined && sentAt === m.sentAt ? m : { ...m, ...(text ? { text } : {}), sentAt };
    });

  let escalation = c.escalation;
  if (sameStep && fix?.escalation && c.escalation) {
    const e = fix.escalation;
    const at = e.at ?? (e.minutes !== undefined && anchorAt ? plus(anchorAt, e.minutes) : c.escalation.at);
    escalation = { ...c.escalation, at, ...(e.agentId ? { agentId: e.agentId } : {}), ...(e.note ? { note: e.note } : {}) };
  }

  // In the data a request starts with the customer's first message, so a retimed chat starts there too.
  const createdAt = fix && messages[0] ? messages[0].sentAt : c.createdAt;
  // Nothing happened after the data's last step: updatedAt follows the fixed times. Otherwise keep the api's.
  const updatedAt = fix && c.updatedAt <= dataLatest
    ? latest([...messages.map((m) => m.sentAt), escalation?.at ?? ""])
    : c.updatedAt;

  return { ...c, messages, escalation, createdAt, updatedAt };
}

/**
 * Email is optional: requests lib/requestInfo marks "none" (the customer gave no email) get an empty email here,
 * so every admin screen shows "No email" and says replies go to "the customer's chat" only (lib/requests sendsTo).
 */
function withoutEmail(c: Conversation): Conversation {
  if (requestInfo[c.id]?.emailStatus !== "none" || c.customer.email === "") return c;
  return { ...c, customer: { ...c.customer, email: "", knownAccount: false } };
}

function copy<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => copy(v)) as T;
  if (value && typeof value === "object" && "messages" in value && Array.isArray((value as unknown as Conversation).messages)) {
    return withoutEmail(adminChat(value as unknown as Conversation)) as T;
  }
  return value;
}

/**
 * Before the prototype opens: partner escalations from the data (c-15, Mai), made through the api so it knows
 * Ecomdy handles them now, then team leader reassigns dated from the chat. Runs once; a failure never blocks a screen.
 */
const ready: Promise<void> = (async () => {
  for (const [id, fix] of Object.entries(chatFixes)) {
    if (!fix.escalateAs) continue;
    const c = await shared.getConversation(id);
    if (!c.partnerId || c.escalation) continue;
    const viewer: AdminViewer = { side: "partner", partnerId: c.partnerId, agentId: fix.escalateAs };
    await shared.escalateToEcomdy(viewer, id, id === "c-15" ? C15_ESCALATION_NOTE : "Escalated");
  }
  for (const [id, minutes] of Object.entries(reassignMinutesAfterHandover)) {
    const reassign = requestInfo[id]?.reassign;
    if (!reassign) continue;
    const c = adminChat(await shared.getConversation(id));
    const o = ownerOf(c);
    if (o.reassign) setOwner(id, { ...o, reassign: { ...o.reassign, at: plus(handoverAt(c), minutes) } });
  }
})().catch(() => {});

/** A partner sees its own people's internal notes, never Ecomdy's. Ecomdy also sees the partner's on an escalated request. */
async function listNotes(viewer: AdminViewer, id: ID) {
  const [notes, agents] = await Promise.all([shared.listInternalNotes(viewer, id), shared.listAgents()]);
  if (viewer.side === "ecomdy") return notes;
  return notes.filter((n) => agents.find((a) => a.id === n.agentId)?.partnerId === viewer.partnerId);
}

/** Api calls that return requests: they wait for `ready`, then get the admin copy. */
const WRAPPED = new Set<string>([
  "listConversations", "getConversation", "getConversationForAdmin",
  "sendTeamReply", "askForMoreInfo", "escalateToEcomdy", "sendBackToPartner",
]);

export const api: typeof shared = new Proxy(shared, {
  get(target, key, receiver) {
    const value = Reflect.get(target, key, receiver);
    if (key === "listInternalNotes") return listNotes;
    if (typeof key !== "string" || !WRAPPED.has(key) || typeof value !== "function") return value;
    return async (...args: unknown[]) => {
      await ready;
      return copy(await (value as (...a: unknown[]) => Promise<unknown>).apply(target, args));
    };
  },
});

