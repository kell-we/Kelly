/**
 * Admin request store: the ONE place every status change goes through, so the Inbox,
 * Request detail and the sidebar count always show the same thing.
 *
 * - Assign, Ask for more info (→ Waiting), Escalate, Reply, Unblock and Keep block use the fake api, which supports them.
 * - Solve (without sending a reply) has no api yet, so the store keeps it here, on top of the api's data,
 *   until the request moves on (e.g. the customer says it isn't solved). Kelly's api is not changed.
 * - Auto-escalation: requests more than N working hours late go to Ecomdy ("Auto: late"). N and on/off come
 *   from Settings (lib/settings, default 8 = 1 working day). It runs for EVERY partner when the app loads
 *   (and at most once a minute after), whoever is signed in, so Ecomdy staff see late requests arrive too.
 * - Ecomdy on escalated requests: Reply & solve, Send back to partner (back to the person who escalated it).
 * - Admins don't reopen requests: the customer does, from the chat.
 *
 * Every screen reads requests through withLocal() and re-reads when useRequestsVersion() changes.
 * In memory only, like the fake api: reloading the page resets both.
 */
import { useSyncExternalStore } from "react";
import { api, NotAllowedError, replyDue } from "@shared/api";
import type { AdminViewer, Agent, Appeal, Conversation, ID, InternalNote, Message, ReplyTimeTarget } from "@shared/types";
import { AUTO_ESCALATION_NOTE } from "./requests";
import { activityFrom, addActivity, autoEscalatedActivity, type ActivityType } from "./activity";
import { logEvent } from "./chatEvents";
import { me } from "./me";
import { awayMessage, isAway } from "./presence";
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

/** Adds the signed-in person's action to "Recent activity" (Overview). Never blocks or fails the action. */
function track(type: ActivityType, c: Conversation, assigneeId?: ID) {
  try { addActivity(activityFrom(me, type, c, assigneeId)); } catch { /* activity is a nice-to-have */ }
}

/** One owner per request: replying or asking for info takes ownership if nobody owns it yet. */
async function ensureOwner(c: Conversation) {
  if (!c.assigneeId) {
    await api.assign(me, c.id, me.agentId);
    logEvent(c.id, { kind: "assigned", at: new Date().toISOString(), agentId: me.agentId });
  }
}

/** Logs "Solved" in the chat (lib/chatEvents) and passes the request through. */
function solvedNow<T extends { id: ID }>(c: T): T {
  logEvent(c.id, { kind: "solved", at: new Date().toISOString() });
  return c;
}

/** The appeals behind these requests, by id (one api call each, in parallel). The Inbox needs them to know which appeals are decided. */
export async function appealsFor(conversations: Conversation[]): Promise<Map<ID, Appeal>> {
  const ids = [...new Set(conversations.flatMap((c) => (c.appealId ? [c.appealId] : [])))];
  const appeals = await Promise.all(ids.map((id) => api.getAppeal(id)));
  return new Map(appeals.map((a) => [a.id, a]));
}

// ---------- Auto-escalation ----------

export const AUTO_LATE_NOTE = AUTO_ESCALATION_NOTE;
/** More than Settings' number of working hours late → escalated to Ecomdy automatically (if it's on). */
function tooLate(c: Conversation, targets: ReplyTimeTarget[], now: Date): boolean {
  const due = replyDue(c, targets, now);
  return Boolean(due.dueAt && due.overdue && businessHoursBetween(new Date(due.dueAt), now) > getRules().autoEscalateHours);
}

let autoRun: Promise<void> | null = null;
let lastAutoRun = 0;

/**
 * Escalates every partner's requests that are more than N working hours late, if Settings has it on.
 * Not appeals (the team that placed the block decides those), and never twice: a request Ecomdy sent back
 * stays with the partner. Runs for all partners, whoever is signed in (Ecomdy staff included), because in the
 * real product it's a server job. Screens await it before loading, so they never show a request that should
 * already be with Ecomdy. At most once a minute; a failure here never blocks a screen.
 *
 * The prototype has one set of Settings rules, so every partner uses them. The escalation is made as the
 * partner's first admin (the api needs a person); screens never show that name for auto ones.
 */
export function runAutoEscalation(): Promise<void> {
  if (autoRun) return autoRun;
  if (!getRules().autoEscalate || Date.now() - lastAutoRun < 60_000) return Promise.resolve();
  autoRun = (async () => {
    const [partners, agents] = await Promise.all([api.listPartners(), api.listAgents()]);
    const now = new Date();
    let moved = 0;
    for (const partner of partners) {
      const actor = agents.find((a) => a.partnerId === partner.id && a.role === "admin") ?? agents.find((a) => a.partnerId === partner.id);
      if (!actor) continue;
      const asPartner: AdminViewer = { side: "partner", partnerId: partner.id, agentId: actor.id };
      const [all, targets] = await Promise.all([api.listConversations(asPartner), api.listReplyTimeTargets(asPartner)]);
      const late = all
        .map(withLocal)
        .filter((c) => c.handledBy === "partner" && !c.appealId && !c.escalation && tooLate(c, targets, now));
      for (const c of late) {
        const moved = await api.escalateToEcomdy(asPartner, c.id, AUTO_LATE_NOTE);
        addActivity(autoEscalatedActivity(moved));
      }
      moved += late.length;
    }
    lastAutoRun = Date.now();
    if (moved > 0) changed();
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
    logEvent(id, { kind: "assigned", at: new Date().toISOString(), agentId: me.agentId });
    track("assigned", c);
    changed();
    return withLocal(c);
  },

  async reply(c: Conversation, text: string): Promise<Conversation> {
    await ensureOwner(c);
    const updated = await api.sendTeamReply(me, c.id, text);
    track("replied", updated);
    return statusFromApi(updated);
  },

  /** Sends the question to the customer's chat; status → Waiting for customer. */
  async askForMoreInfo(c: Conversation, question: string): Promise<Conversation> {
    await ensureOwner(c);
    const updated = await api.askForMoreInfo(me, c.id, question);
    const asked = [...updated.messages].reverse().find((m) => m.from === "team");
    if (asked) questionIds.add(asked.id);
    track("asked_info", updated);
    return statusFromApi(updated);
  },

  /** Status → Escalated; owner → the escalation team. The partner can still view it and add notes. */
  async escalate(id: ID, note: string): Promise<Conversation> {
    const c = await api.escalateToEcomdy(me, id, note);
    if (c.escalation) logEvent(id, { kind: "escalated", at: c.escalation.at });
    track("escalated", c);
    return statusFromApi(c);
  },

  /** Status → Solved. Only after at least one real reply (a question from "Ask for more info" doesn't count). */
  async solve(c: Conversation): Promise<Conversation> {
    if (!hasRealReply(c)) throw new NotAllowedError("Reply to the customer first.");
    local.set(c.id, { status: "solved", at: c.updatedAt });
    solvedNow(c);
    track("solved", c);
    changed();
    return withLocal(c);
  },

  /** Unblock: the customer gets "Your account is unblocked." in the chat + email; status → Solved. */
  async unblock(c: Conversation): Promise<Conversation> {
    if (!c.appealId) throw new NotAllowedError("This request isn't an appeal.");
    await ensureOwner(c);
    await api.decideAppeal(me, c.appealId, { unblock: true });
    solvedNow(c);
    const updated = await api.getConversationForAdmin(me, c.id);
    track("unblocked", updated);
    return statusFromApi(updated);
  },

  /** Keep block: the customer gets the reason in the chat + email; it stays Blocked and counts as done. */
  async keepBlock(c: Conversation, reason: string): Promise<Conversation> {
    if (!c.appealId) throw new NotAllowedError("This request isn't an appeal.");
    await ensureOwner(c);
    await api.decideAppeal(me, c.appealId, { unblock: false, reason });
    const updated = await api.getConversationForAdmin(me, c.id);
    track("kept_blocked", updated);
    return statusFromApi(updated);
  },

  /** Assign to a teammate (or nobody). Ecomdy's Escalated request uses it for Linh / Minh. Never to someone who's Away. */
  async assignTo(id: ID, agentId: ID | null): Promise<Conversation> {
    if (agentId && agentId !== me.agentId && isAway(agentId)) {
      const who = (await api.listTeam(me)).find((a) => a.id === agentId)?.firstName ?? "This teammate";
      throw new NotAllowedError(awayMessage(who));
    }
    const c = await api.assign(me, id, agentId);
    if (agentId) {
      logEvent(id, { kind: "assigned", at: new Date().toISOString(), agentId });
      track("assigned", c, agentId);
    }
    changed();
    return withLocal(c);
  },

  /** Ecomdy on an escalated request: the reply goes to the customer's chat + email, status → Solved. Takes ownership if nobody has it. */
  async replyAndSolve(c: Conversation, text: string): Promise<Conversation> {
    await ensureOwner(c);
    const updated = solvedNow(await api.sendTeamReply(me, c.id, text, true));
    track("replied", updated);
    track("solved", updated);
    return statusFromApi(updated);
  },

  /**
   * Ecomdy → partner, with a reason the partner team sees ("Sent back to your team" banner).
   * The api leaves it unassigned, so it goes back to the person who escalated it (In progress).
   * Auto-escalated ones had no owner, so they go back unassigned (Open).
   * Ecomdy can't see it any more afterwards (privacy rule).
   */
  async sendBack(c: Conversation, reason: string): Promise<void> {
    const auto = c.escalation?.note === AUTO_LATE_NOTE;
    const escalatedBy = c.escalation?.agentId;
    const partnerId = c.partnerId;
    const back = await api.sendBackToPartner(me, c.id, reason);
    if (back?.escalation) logEvent(c.id, { kind: "sent_back", at: back.escalation.at });
    track("sent_back", back ?? c);
    if (!auto && escalatedBy && partnerId) {
      // The partner's own action in the real product; the prototype makes it as that person.
      await api.assign({ side: "partner", partnerId, agentId: escalatedBy }, c.id, escalatedBy);
      logEvent(c.id, { kind: "assigned", at: new Date().toISOString(), agentId: escalatedBy });
    }
    local.delete(c.id);
    changed();
  },

  /** `c`: the request it's on, for "Recent activity" (passed by Request detail, so no extra api call). */
  async addNote(id: ID, text: string, c?: Conversation): Promise<InternalNote> {
    const note = await api.addInternalNote(me, id, text);
    if (c) track("note", c);
    changed();
    return note;
  },
};
