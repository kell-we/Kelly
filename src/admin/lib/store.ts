/**
 * Admin request store: the ONE place every status change goes through, so the Inbox,
 * Request detail and the sidebar count always show the same thing.
 *
 * - Assign, Ask for more info (→ Waiting), Escalate, Reply, Unblock and Keep block use the fake api, which supports them.
 * - Solve (without sending a reply) has no api yet, so the store keeps it here, on top of the api's data,
 *   until the request moves on (e.g. the customer says it isn't solved). Kelly's api is not changed.
 * - Auto-escalation: requests more than N working hours late go to Ecomdy ("Auto: late"). N and on/off come
 *   from Settings (lib/settings, default 8 = 1 working day).
 * - Admins don't reopen requests: the customer does, from the chat.
 *
 * Every screen reads requests through withLocal() and re-reads when useRequestsVersion() changes.
 * In memory only, like the fake api: reloading the page resets both.
 */
import { useSyncExternalStore } from "react";
import { api, NotAllowedError, replyDue } from "@shared/api";
import type { Agent, Appeal, Conversation, ID, InternalNote, Message, ReplyTimeTarget } from "@shared/types";
import { me } from "./me";
import { getRules, markRemoved } from "./settings";
import { businessHoursBetween } from "./time";

/**
 * Status changes the api can't make yet (Solve without a reply). Each remembers the request's
 * updatedAt: if anything happens after it (e.g. the customer reopens it), the api's status wins again.
 */
const local = new Map<ID, { status: Conversation["status"]; at: string }>();

/**
 * Staff messages sent with "Ask for more info". In the data they look like any staff message,
 * so the store remembers them: a question doesn't solve anything.
 */
const questionIds = new Set<ID>();

let version = 0;
const listeners = new Set<() => void>();
export function changed() {
  version++;
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Changes whenever a request changes. Use it as an effect dependency to re-read data. */
export function useRequestsVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

/** The request as every admin screen should see it (api data + local status changes). */
export function withLocal(c: Conversation): Conversation {
  const patch = local.get(c.id);
  return patch && patch.at === c.updatedAt ? { ...c, status: patch.status } : c;
}

/** The api just changed the status, so its answer is the truth again. */
function statusFromApi(c: Conversation): Conversation {
  local.delete(c.id);
  changed();
  return c;
}

/**
 * Was this staff message a question ("Ask for more info") rather than a real reply?
 * Either the store saw it being asked, or (fake data) it's the latest staff message while the
 * request is still Waiting for customer: that's the question they haven't answered yet.
 */
export function isQuestion(c: Conversation, m: Message): boolean {
  if (m.from !== "team") return false;
  if (questionIds.has(m.id)) return true;
  const lastStaff = [...c.messages].reverse().find((x) => x.from === "team");
  return c.status === "waiting_for_customer" && lastStaff?.id === m.id;
}

/** Staff replies that answer the customer (questions don't count). */
const realReplies = (c: Conversation) => c.messages.filter((m) => m.from === "team" && !isQuestion(c, m));

/** Solve unlocks only after a real reply (Send). */
export const hasRealReply = (c: Conversation) => realReplies(c).length > 0;

/** The latest real reply, e.g. to suggest as a chatbot answer. "" if none. */
export const lastRealReply = (c: Conversation) => realReplies(c).at(-1)?.text ?? "";

/** One owner per request: replying or asking for info takes ownership if nobody owns it yet. */
async function ensureOwner(c: Conversation) {
  if (!c.assigneeId) await api.assign(me, c.id, me.agentId);
}

/** The appeals behind these requests, by id (one api call each, in parallel). The Inbox needs them to know which appeals are decided. */
export async function appealsFor(conversations: Conversation[]): Promise<Map<ID, Appeal>> {
  const ids = [...new Set(conversations.flatMap((c) => (c.appealId ? [c.appealId] : [])))];
  const appeals = await Promise.all(ids.map((id) => api.getAppeal(id)));
  return new Map(appeals.map((a) => [a.id, a]));
}

// ---------- Auto-escalation ----------

export const AUTO_LATE_NOTE = "Auto: late";
/** More than Settings' number of working hours late → escalated to Ecomdy automatically (if it's on). */
function tooLate(c: Conversation, targets: ReplyTimeTarget[], now: Date): boolean {
  const due = replyDue(c, targets, now);
  return Boolean(due.dueAt && due.overdue && businessHoursBetween(new Date(due.dueAt), now) > getRules().autoEscalateHours);
}

let autoRun: Promise<void> | null = null;
let lastAutoRun = 0;

/**
 * Escalates this team's requests that are more than N working hours late, if Settings has it on (not appeals: the team that
 * placed the block decides those). Screens await it before loading, so they never show a request
 * that should already be with Ecomdy. Runs at most once a minute; a failure here never blocks a screen.
 */
export function runAutoEscalation(): Promise<void> {
  if (autoRun) return autoRun;
  // Only partner teams escalate to Ecomdy; Ecomdy staff have no one to escalate to.
  if (me.side !== "partner" || !getRules().autoEscalate || Date.now() - lastAutoRun < 60_000) return Promise.resolve();
  autoRun = (async () => {
    const [all, targets] = await Promise.all([api.listConversations(me), api.listReplyTimeTargets(me)]);
    const now = new Date();
    const late = all
      .map(withLocal)
      .filter((c) => c.handledBy === me.side && !c.appealId && c.escalation?.state !== "escalated" && tooLate(c, targets, now));
    for (const c of late) await api.escalateToEcomdy(me, c.id, AUTO_LATE_NOTE);
    lastAutoRun = Date.now();
    if (late.length > 0) changed();
  })()
    .catch(() => {})
    .finally(() => { autoRun = null; });
  return autoRun;
}

// ---------- Settings (A6) ----------

/** After Settings are saved: re-check auto-escalation now (new limit) and let every screen re-read (new reply times). */
export function settingsSaved() {
  lastAutoRun = 0;
  changed();
}

/** Open requests a teammate owns: they go back to Unassigned if the teammate is removed. */
export async function openRequestsOf(agentId: ID): Promise<Conversation[]> {
  const all = (await api.listConversations(me)).map(withLocal);
  return all.filter((c) => c.assigneeId === agentId && c.handledBy === me.side && c.status !== "solved" && c.status !== "closed");
}

export const team = {
  async remove(agent: Agent): Promise<number> {
    if (agent.id === me.agentId) throw new Error("You can't remove yourself.");
    const open = await openRequestsOf(agent.id);
    for (const c of open) await api.assign(me, c.id, null);
    markRemoved(agent.id);
    changed();
    return open.length;
  },
};

export const requests = {
  async assignToMe(id: ID): Promise<Conversation> {
    // Assigning doesn't change the status, so a local status (e.g. Solved) stays.
    const c = await api.assign(me, id, me.agentId);
    changed();
    return withLocal(c);
  },

  async reply(c: Conversation, text: string): Promise<Conversation> {
    await ensureOwner(c);
    return statusFromApi(await api.sendTeamReply(me, c.id, text));
  },

  /** Sends the question to the customer's chat; status → Waiting for customer. */
  async askForMoreInfo(c: Conversation, question: string): Promise<Conversation> {
    await ensureOwner(c);
    const updated = await api.askForMoreInfo(me, c.id, question);
    const asked = [...updated.messages].reverse().find((m) => m.from === "team");
    if (asked) questionIds.add(asked.id);
    return statusFromApi(updated);
  },

  /** Status → Escalated; owner → the escalation team. The partner can still view it and add notes. */
  async escalate(id: ID, note: string): Promise<Conversation> {
    return statusFromApi(await api.escalateToEcomdy(me, id, note));
  },

  /** Status → Solved. Only after at least one real reply (a question from "Ask for more info" doesn't count). */
  async solve(c: Conversation): Promise<Conversation> {
    if (!hasRealReply(c)) throw new NotAllowedError("Reply to the customer first.");
    local.set(c.id, { status: "solved", at: c.updatedAt });
    changed();
    return withLocal(c);
  },

  /** Unblock: the customer gets "Your account is unblocked." in the chat + email; status → Solved. */
  async unblock(c: Conversation): Promise<Conversation> {
    if (!c.appealId) throw new NotAllowedError("This request isn't an appeal.");
    await ensureOwner(c);
    await api.decideAppeal(me, c.appealId, { unblock: true });
    return statusFromApi(await api.getConversationForAdmin(me, c.id));
  },

  /** Keep block: the customer gets the reason in the chat + email; it stays Blocked and counts as done. */
  async keepBlock(c: Conversation, reason: string): Promise<Conversation> {
    if (!c.appealId) throw new NotAllowedError("This request isn't an appeal.");
    await ensureOwner(c);
    await api.decideAppeal(me, c.appealId, { unblock: false, reason });
    return statusFromApi(await api.getConversationForAdmin(me, c.id));
  },

  async addNote(id: ID, text: string): Promise<InternalNote> {
    const note = await api.addInternalNote(me, id, text);
    changed();
    return note;
  },
};
