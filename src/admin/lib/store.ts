/**
 * Admin request store: the ONE place every status change goes through, so the Inbox,
 * Request detail and the sidebar count always show the same thing.
 *
 * - Ask for more info (→ Waiting), Reply, Unblock and Keep block use the fake api, which supports them.
 * - Owners (auto-assign) live in lib/owners, not in the api's assigneeId. Nobody assigns themselves: every request
 *   gets an owner from the start, and only the team leader can Reassign (with a reason).
 * - Escalate, Send back and the automatic escalations (late, or no active partner account) are here too.
 *   Only the team handling a request can act on it: a partner can still read one it escalated.
 * - Solve (without sending a reply) has no api yet, so the store keeps it here, on top of the api's data,
 *   until the request moves on (e.g. the customer says it isn't solved). Kelly's api is not changed.
 * - Admins don't reopen requests: the customer does, from the chat.
 * - Undo: solve, reassign and reply return an `undo`. A reply can't be taken back once the customer (or their inbox)
 *   has it, so it's HELD for the Undo time: every admin screen shows it as sent, the customer gets it when the time
 *   is up ("Replies on hold" below).
 *
 * Every screen reads requests through withLocal() and re-reads when useRequestsVersion() changes.
 * In memory only, like the fake api: reloading the page resets both.
 */
import { useSyncExternalStore } from "react";
import { api, canAct, NotAllowedError } from "./adminApi";
import type { AdminViewer, Agent, Appeal, Conversation, ID, InternalNote, Message } from "@shared/types";
import { activityFrom, addActivity, autoEscalatedActivity, type ActivityType } from "./activity";
import { logEvent } from "./chatEvents";
import { me, type Viewer } from "./me";
import { autoAssign, getStaff, hasActivePartner, isTeamLeader, ownerOf, setOwner, setStaff, syncOwners } from "./owners";
import { awayMessage, isAway } from "./presence";
import { getRules, isActiveMember } from "./settings";
import { isQuestion, markQuestion } from "./questions";
import { whyNotSend } from "./whiteLabel";
import { AUTO_LATE_NOTE, NO_PARTNER_NOTE, isAutoEscalated, isEscalated } from "./requests";
import { businessHoursBetween } from "./time";
import { ruleReplyDue } from "./urgencyRules";

/**
 * Status changes the api can't make yet (Solve without a reply). Each remembers the request's
 * updatedAt: if anything happens after it (e.g. the customer reopens it), the api's status wins again.
 */
const local = new Map<ID, { status: Conversation["status"]; at: string }>();
/** Saved, but the button or row is still playing its animation (lib/work, lib/solving): screens show the request as it was until it ends. */
const onShow = new Set<ID>();
export const isOnShow = (id: ID) => onShow.has(id);
export function holdStatus(ids: ID[]) { ids.forEach((id) => onShow.add(id)); }
export function releaseStatus(ids: ID[]) { ids.forEach((id) => onShow.delete(id)); changed(); }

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
  const h = held.get(c.id);
  if (h) {
    if (c.messages.some((m) => m.id === h.message.id)) return c; // already applied
    return { ...c, messages: [...c.messages, h.message], status: !h.solve ? "team_replied" : onShow.has(c.id) ? c.status : "solved", updatedAt: h.message.sentAt };
  }
  // A copy read just before a held reply went out: use the newer one, so the reply never blinks away.
  const sent = lastSent.get(c.id);
  const now = sent && sent.updatedAt > c.updatedAt ? sent : c;
  const patch = local.get(now.id);
  return patch && patch.at === now.updatedAt && !onShow.has(now.id) ? { ...now, status: patch.status } : now;
}

// ---------- Replies on hold (Undo) ----------

interface Held {
  message: Message;
  solve: boolean;
  /** Who sent it (they may have signed out before it goes). */
  viewer: Viewer;
  sending: Promise<Conversation> | null;
  /** Called when it goes out, so the Undo button goes too. */
  onSending?: () => void;
}
const held = new Map<ID, Held>();
/** The request as the api returned it after a held reply went out. */
const lastSent = new Map<ID, Conversation>();
/** Real messages that were already on screen as a held one (so the chat doesn't animate them twice). */
const alreadyShown = new Set<ID>();
export const wasOnHold = (messageId: ID) => alreadyShown.has(messageId);
/** Text of an undone (or failed) reply, to put back in the reply box. */
const drafts = new Map<ID, string>();
export function takeDraft(id: ID): string | null {
  const text = drafts.get(id) ?? null;
  drafts.delete(id);
  return text;
}
let nextHeld = 1;

/** Sends a held reply to the customer now. Nothing on hold: does nothing. */
export function sendHeld(id: ID): Promise<Conversation | null> {
  const h = held.get(id);
  if (!h) return Promise.resolve(null);
  h.sending ??= (async () => {
    h.onSending?.();
    try {
      const updated = await api.sendTeamReply(h.viewer, id, h.message.text, h.solve);
      const real = updated.messages.at(-1);
      if (real) alreadyShown.add(real.id);
      if (h.solve) logEvent(id, { kind: "solved", at: updated.updatedAt });
      try {
        addActivity(activityFrom(h.viewer, "replied", updated));
        if (h.solve) addActivity(activityFrom(h.viewer, "solved", updated));
      } catch { /* activity is a nice-to-have */ }
      lastSent.set(id, updated);
      return updated;
    } catch (e) {
      drafts.set(id, h.message.text);
      throw e;
    } finally {
      held.delete(id);
      local.delete(id);
      changed();
    }
  })();
  return h.sending;
}

/** Signing out or switching user: everything on hold goes out now, as the person who wrote it. */
export function flushHeld() {
  for (const id of [...held.keys()]) sendHeld(id).catch(() => {});
}

/** Before another action on the same request: its held reply goes out first, so things happen in order. */
async function settle(c: Conversation): Promise<Conversation> {
  const sent = await sendHeld(c.id);
  return sent ? withLocal(sent) : c;
}

/** An action that can be taken back. */
export interface Undoable { undo: () => void }
/** A reply on hold: `undo` takes it back, `send` lets it go. */
export interface HeldReply extends Undoable { c: Conversation; send: () => Promise<Conversation | null>; onSending: (fn: () => void) => void }

/** The api just changed the status, so its answer is the truth again. */
function statusFromApi(c: Conversation): Conversation {
  local.delete(c.id);
  changed();
  return c;
}

/** "Ask for more info" questions live in lib/questions (shared with lib/requests); re-exported for older imports. */
export { isQuestion };

/** Staff replies that answer the customer (questions don't count). */
const realReplies = (c: Conversation) => c.messages.filter((m) => m.from === "team" && !isQuestion(c, m));

/** Solve unlocks only after a real reply (Send). */
export const hasRealReply = (c: Conversation) => realReplies(c).length > 0;

/** The latest real reply, e.g. to suggest as a chatbot answer. "" if none. */
export const lastRealReply = (c: Conversation) => realReplies(c).at(-1)?.text ?? "";

/** Adds the signed-in person's action to "Recent activity" (Overview). Never blocks or fails the action. */
function track(type: ActivityType, c: Conversation, assigneeId?: ID): () => void {
  try { return addActivity(activityFrom(me, type, c, assigneeId)); } catch { return () => {}; /* activity is a nice-to-have */ }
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

// ---------- Auto-assign and automatic escalation ----------

/** Every request of every team. For the automatic jobs only (a server's work in the real product), never for a screen. */
export async function everyRequest(): Promise<Conversation[]> {
  const partners = await api.listPartners();
  const viewers: AdminViewer[] = [
    { side: "ecomdy", agentId: "" },
    ...partners.map((p): AdminViewer => ({ side: "partner", partnerId: p.id, agentId: "" })),
  ];
  const lists = await Promise.all(viewers.map((v) => api.listConversations(v)));
  return [...new Map(lists.flat().map((c) => [c.id, withLocal(c)])).values()];
}

const isOpen = (c: Conversation) => c.status !== "solved" && c.status !== "closed" && c.status !== "bot_answering";

/** More than Settings' number of working hours past its reply time. */
function tooLate(c: Conversation, now: Date): boolean {
  const due = ruleReplyDue(c, now);
  return Boolean(due.dueAt && due.overdue && businessHoursBetween(new Date(due.dueAt), now) > getRules().autoEscalateHours);
}

/** Why this partner request must go to Ecomdy by itself, or null. An appeal only moves when its partner has nobody active to decide it. */
function autoEscalateNote(c: Conversation, now: Date): string | null {
  if (c.handledBy !== "partner" || !c.partnerId || !isOpen(c)) return null;
  if (!hasActivePartner(c.partnerId)) return NO_PARTNER_NOTE;
  // Never twice for being late: a request Ecomdy sent back stays with the partner.
  return getRules().autoEscalate && !c.appealId && !c.escalation && tooLate(c, now) ? AUTO_LATE_NOTE : null;
}

/**
 * Escalates every partner request that must go to Ecomdy, then gives an owner to every open request without one.
 * `agents`: everyone, as they are right now. Returns the requests as they are afterwards.
 */
export async function autoEscalateAndAssign(agents: Agent[], all: Conversation[]): Promise<Conversation[]> {
  setStaff(agents);
  const now = new Date();
  let moved = false;
  const after = await Promise.all(all.map(async (c) => {
    const note = autoEscalateNote(c, now);
    if (!note) return c;
    // The api wants a person. Screens never show a name for automatic ones.
    const agentId = agents.find((a) => a.partnerId === c.partnerId)?.id ?? "";
    try {
      const up = await api.escalateToEcomdy({ side: "partner", partnerId: c.partnerId!, agentId }, c.id, note);
      local.delete(c.id);
      moved = true;
      logEvent(c.id, { kind: "escalated", at: up.escalation!.at });
      addActivity(autoEscalatedActivity(up));
      return up;
    } catch { return c; /* another screen's run did it first */ }
  }));
  syncOwners(after);
  if (moved) changed();
  return after;
}

/** Screens await it before loading, so nothing shows in the wrong place. A failure never blocks a screen. */
export async function assignOwners(): Promise<void> {
  try {
    const [agents, all] = await Promise.all([api.listAgents(), everyRequest()]);
    await autoEscalateAndAssign(agents, all);
  } catch { /* the owners from lib/requestInfo still show */ }
}

/** Only the team handling a request can act on it. */
function mustAct(c: Conversation) {
  if (!canAct(me, c)) throw new NotAllowedError("Another team is handling this request now.");
}

/** Nothing that goes to a partner's customer names Ecomdy or its staff (lib/whiteLabel). */
function mustBeNeutral(c: Conversation, text: string | undefined) {
  const why = whyNotSend(c, text, getStaff());
  if (why) throw new NotAllowedError(why);
}

export const requests = {
  /**
   * Team leader only (Ecomdy's, or the partner company's): give a request their team handles to someone else on it,
   * with a short reason. A request that is with Ecomdy can't be reassigned by a partner.
   * Request detail then shows "Reassigned by Linh: reason", and the new owner gets a notification.
   */
  async reassign(c: Conversation, agentId: ID, reason: string): Promise<Undoable> {
    if (!isTeamLeader(me)) throw new NotAllowedError("Only the team leader can reassign requests.");
    const now = await api.getConversationForAdmin(me, c.id);
    mustAct(now);
    if (!isOpen(withLocal(now))) throw new NotAllowedError("This request is already solved.");
    if (!reason.trim()) throw new NotAllowedError("Add a short reason.");
    const people = await api.listTeam(me);
    const who = people.find((a) => a.id === agentId);
    if (!who || !isActiveMember(who)) throw new NotAllowedError("Pick someone who can sign in.");
    if (agentId === ownerOf(c).agentId) throw new NotAllowedError(`${who.firstName} already owns it.`);
    if (agentId !== me.agentId && isAway(agentId)) throw new NotAllowedError(awayMessage(who.firstName));
    const at = new Date().toISOString();
    const before = ownerOf(c);
    setOwner(c.id, { agentId, assignedBy: "team leader", reassign: { byAgentId: me.agentId, reason: reason.trim(), at } });
    const unlog = logEvent(c.id, { kind: "assigned", at, agentId, reassign: { byAgentId: me.agentId, reason: reason.trim(), fromAgentId: before.agentId, before } });
    const untrack = track("assigned", c, agentId);
    changed();
    return { undo: () => { setOwner(c.id, before); unlog(); untrack(); changed(); } };
  },

  /**
   * Send reply / Send & solve (`solve`): the reply goes to the customer's chat (+ email when they gave one); the owner
   * stays. It's put on hold first (see "Replies on hold"): the caller calls `send` when the Undo time is up.
   */
  async reply(c: Conversation, text: string, solve = false): Promise<HeldReply> {
    mustBeNeutral(c, text);
    await settle(c);
    const h: Held = {
      message: { id: `held-${nextHeld++}`, conversationId: c.id, from: "team", agentId: me.agentId, text, sentAt: new Date().toISOString() },
      solve, viewer: { ...me }, sending: null,
    };
    // In the chat straight away, before the check below.
    held.set(c.id, h);
    changed();
    // Checks now that it can still be answered, so a problem shows at once and not after the Undo time.
    let current: Conversation;
    try {
      current = await api.getConversationForAdmin(me, c.id);
      if (!canAct(me, current)) throw new NotAllowedError("You can't reply to this request any more.");
    } catch (e) {
      if (held.get(c.id) === h && !h.sending) { held.delete(c.id); changed(); } // out of the chat again; the reply box puts the text back
      throw e;
    }
    return {
      c: withLocal(current),
      send: () => sendHeld(c.id),
      onSending: (fn) => { if (h.sending) fn(); else h.onSending = fn; }, // already going out: at once
      undo: () => {
        if (held.get(c.id) !== h || h.sending) return; // it has already gone
        held.delete(c.id);
        drafts.set(c.id, text);
        changed();
      },
    };
  },

  /** Sends the question to the customer's chat; status → Waiting for customer. */
  async askForMoreInfo(c: Conversation, question: string): Promise<Conversation> {
    mustBeNeutral(c, question);
    await settle(c);
    const updated = await api.askForMoreInfo(me, c.id, question);
    const asked = [...updated.messages].reverse().find((m) => m.from === "team");
    if (asked) markQuestion(asked.id);
    track("asked_info", updated);
    return statusFromApi(updated);
  },

  /** Partner → Ecomdy, with a note. Ecomdy's auto-assign picks the owner. The partner can still read it. */
  async escalate(c: Conversation, note: string): Promise<Conversation> {
    if (me.side !== "partner") throw new NotAllowedError("Only a partner can escalate to Ecomdy.");
    if (c.appealId) throw new NotAllowedError("Appeals can't be escalated: the team that placed the block decides.");
    if (!note.trim()) throw new NotAllowedError("Add a short note, so Ecomdy knows what to check.");
    const now = await settle(c);
    if (!isOpen(now)) throw new NotAllowedError("This request is already solved.");
    const up = await api.escalateToEcomdy(me, c.id, note);
    autoAssign(up);
    logEvent(c.id, { kind: "escalated", at: up.escalation!.at });
    track("escalated", up);
    return statusFromApi(up);
  },

  /**
   * Ecomdy → partner, with a reason the partner sees. It goes back to the person who escalated it if they can still own it,
   * otherwise to the least busy person there. Ecomdy can't see it any more afterwards.
   */
  async sendBack(c: Conversation, reason: string): Promise<void> {
    if (me.side !== "ecomdy") throw new NotAllowedError("Only Ecomdy can send a request back.");
    if (!reason.trim()) throw new NotAllowedError("Add a reason, so the partner knows what to do next.");
    const agents = await api.listAgents();
    setStaff(agents);
    if (c.partnerId && !hasActivePartner(c.partnerId)) throw new NotAllowedError("This partner has no active account, so nobody there can take it.");
    const now = await settle(c);
    if (!isOpen(now)) throw new NotAllowedError("This request is already solved.");
    if (c.appealId) throw new NotAllowedError("Appeals can't be sent back: the team that placed the block decides.");
    const by = isAutoEscalated(now) ? undefined : agents.find((a) => a.id === now.escalation?.agentId);
    const back = await api.sendBackToPartner(me, c.id, reason);
    logEvent(c.id, { kind: "sent_back", at: back.escalation!.at });
    track("sent_back", back);
    if (by && isActiveMember(by) && by.partnerId === back.partnerId) setOwner(c.id, { agentId: by.id, assignedBy: "auto" });
    else autoAssign(back);
    statusFromApi(back);
  },

  /** Status → Solved. Only after at least one real reply (a question from "Ask for more info" doesn't count). */
  async solve(request: Conversation): Promise<Undoable> {
    mustAct(request);
    const c = await settle(request);
    if (!hasRealReply(c)) throw new NotAllowedError("Reply to the customer first.");
    local.set(c.id, { status: "solved", at: c.updatedAt });
    const unlog = logEvent(c.id, { kind: "solved", at: new Date().toISOString() });
    const untrack = track("solved", c);
    changed();
    return { undo: () => { local.delete(c.id); unlog(); untrack(); changed(); } };
  },

  /**
   * Unblock: the customer gets "Your account is unblocked." in the chat (+ email when they gave one), followed by the optional
   * note for the customer; status → Solved.
   */
  async unblock(c: Conversation, note?: string): Promise<Conversation> {
    if (!c.appealId) throw new NotAllowedError("This request isn't an appeal.");
    mustBeNeutral(c, note);
    await settle(c);
    await api.decideAppeal(me, c.appealId, { unblock: true, note: note?.trim() || undefined });
    solvedNow(c);
    const updated = await api.getConversationForAdmin(me, c.id);
    track("unblocked", updated);
    return statusFromApi(updated);
  },

  /** Keep block: the customer gets the reason in the chat (+ email when they gave one); it stays Blocked and counts as done. */
  async keepBlock(c: Conversation, reason: string): Promise<Conversation> {
    if (!c.appealId) throw new NotAllowedError("This request isn't an appeal.");
    mustBeNeutral(c, reason);
    await settle(c);
    await api.decideAppeal(me, c.appealId, { unblock: false, reason });
    const updated = await api.getConversationForAdmin(me, c.id);
    track("kept_blocked", updated);
    return statusFromApi(updated);
  },

  /** Also open to the partner on a request it escalated: Ecomdy reads those notes. `c`: the request it's on, for "Recent activity" (passed by Request detail, so no extra api call). */
  async addNote(id: ID, text: string, c?: Conversation): Promise<InternalNote> {
    const now = await api.getConversationForAdmin(me, id);
    if (!(me.side === "partner" && isEscalated(now) && !now.appealId)) mustAct(now);
    const note = await api.addInternalNote(me, id, text);
    if (c) track("note", c);
    changed();
    return note;
  },
};
