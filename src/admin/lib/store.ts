/**
 * Admin request store: the ONE place every status change goes through, so the Inbox,
 * Request detail and the sidebar count always show the same thing.
 *
 * - Ask for more info (→ Waiting), Escalate, Reply, Unblock and Keep block use the fake api, which supports them.
 * - Owners (auto-assign) live in lib/owners, not in the api's assigneeId. Nobody assigns themselves: every request
 *   gets an owner from the start, and only the team leader can Reassign (with a reason).
 * - Solve (without sending a reply) has no api yet, so the store keeps it here, on top of the api's data,
 *   until the request moves on (e.g. the customer says it isn't solved). Kelly's api is not changed.
 * - Auto-escalation: requests more than N working hours late go to Ecomdy ("Auto: late"). N and on/off come
 *   from Settings (lib/settings, default 8 = 1 working day). It runs for EVERY partner when the app loads
 *   (and at most once a minute after), whoever is signed in, so Ecomdy staff see late requests arrive too.
 * - Ecomdy on escalated requests: Reply & solve, Send back to partner (back to the person who escalated it).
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
import { AUTO_ESCALATION_NOTE } from "./requests";
import { activityFrom, addActivity, autoEscalatedActivity, type ActivityType } from "./activity";
import { logEvent } from "./chatEvents";
import { me } from "./me";
import { autoAssign, isTeamLeader, leaderOf, ownerOf, setOwner, setStaff, sideOfViewer, syncOwners } from "./owners";
import { teamLeaders } from "./requestInfo";
import { awayMessage, isAway } from "./presence";
import { getRules, isRemoved, markRemoved } from "./settings";
import { businessHoursBetween } from "./time";
import { ruleReplyDue } from "./urgencyRules";
import { isQuestion, markQuestion } from "./questions";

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
  viewer: AdminViewer;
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

// ---------- Auto-escalation ----------

export const AUTO_LATE_NOTE = AUTO_ESCALATION_NOTE;
/** More than Settings' number of working hours past its urgency rule's reply time → escalated to Ecomdy automatically (if it's on). */
function tooLate(c: Conversation, now: Date): boolean {
  const due = ruleReplyDue(c, now);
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
export async function runAutoEscalation(): Promise<void> {
  await escalateLate();
  await syncAllOwners();
}

/**
 * Auto-assign for every side (a server job in the real product, like auto-escalation): reads each side's requests
 * as its team leader, so the "least busy" counts are complete, and gives an owner to any request without one.
 * Never blocks a screen: ownerOf() still auto-assigns on the spot if this hasn't run.
 */
async function syncAllOwners(): Promise<void> {
  try {
    const [partners, agents] = await Promise.all([api.listPartners(), api.listAgents()]);
    setStaff(agents);
    const viewers: AdminViewer[] = [
      { side: "ecomdy", agentId: teamLeaders.ecomdy },
      ...partners.map((p): AdminViewer => ({ side: "partner", partnerId: p.id, agentId: teamLeaders[p.id] ?? agents.find((a) => a.partnerId === p.id)?.id ?? "" })),
    ];
    const lists = await Promise.all(viewers.map((v) => api.listConversations(v)));
    const all = new Map(lists.flat().map((c) => [c.id, withLocal(c)]));
    syncOwners([...all.values()]);
  } catch { /* the owners from lib/requestInfo still show */ }
}

function escalateLate(): Promise<void> {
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
      const all = await api.listConversations(asPartner);
      const late = all
        .map(withLocal)
        .filter((c) => c.handledBy === "partner" && !c.appealId && !c.escalation && tooLate(c, now));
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

/** Open requests a teammate owns: auto-assigned to the least busy person left if the teammate is removed. */
export async function openRequestsOf(agentId: ID): Promise<Conversation[]> {
  const all = (await api.listConversations(me)).map(withLocal);
  return all.filter((c) => c.handledBy === me.side && c.status !== "solved" && c.status !== "closed" && ownerOf(c).agentId === agentId);
}

const onlyAdmins = async () => {
  const mine = (await api.listTeam(me)).find((a) => a.id === me.agentId);
  if (mine?.role !== "admin") throw new Error("Only an Admin can manage accounts.");
};

export const team = {
  async create(input: { firstName: string; email: string; role: "admin" | "agent" }): Promise<Agent> {
    await onlyAdmins();
    const a = await api.createAgent(input);
    changed();
    return a;
  },
  async setRole(agent: Agent, role: "admin" | "agent") {
    await onlyAdmins();
    if (agent.id === me.agentId) throw new Error("You can't change your own role. Ask another Admin.");
    await api.updateAgent(agent.id, { role });
    changed();
  },
  async makeLeader(agent: Agent) {
    await onlyAdmins();
    if (agent.status === "invited") throw new Error("They need to sign in once first.");
    teamLeaders.ecomdy = agent.id;
    changed();
  },
  async remove(agent: Agent): Promise<number> {
    await onlyAdmins();
    if (agent.id === me.agentId) throw new Error("You can't remove yourself.");
    if (agent.id === leaderOf(sideOfViewer(me))) throw new Error("You can't remove the team leader.");
    const open = await openRequestsOf(agent.id);
    markRemoved(agent.id);
    for (const c of open) {
      const owner = autoAssign(c, agent.id);
      logEvent(c.id, { kind: "assigned", at: new Date().toISOString(), agentId: owner.agentId });
    }
    changed();
    return open.length;
  },
};

export const requests = {
  /**
   * Team leader only: give the request to someone else on the same side, with a short reason.
   * Request detail then shows "Reassigned by Hoa: reason", and the new owner gets a notification.
   */
  async reassign(c: Conversation, agentId: ID, reason: string): Promise<Undoable> {
    if (!isTeamLeader(me)) throw new NotAllowedError("Only the team leader can reassign requests.");
    if (c.handledBy !== me.side) throw new NotAllowedError("Only the team handling it can reassign it.");
    if (!reason.trim()) throw new NotAllowedError("Add a short reason.");
    const people = await api.listTeam(me);
    const who = people.find((a) => a.id === agentId);
    if (!who || who.status === "invited") throw new NotAllowedError("Pick someone on your team.");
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
      if (!canAct(me, current)) throw new NotAllowedError("Another team is handling this request now, so you can't reply.");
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
    await settle(c);
    const updated = await api.askForMoreInfo(me, c.id, question);
    const asked = [...updated.messages].reverse().find((m) => m.from === "team");
    if (asked) markQuestion(asked.id);
    track("asked_info", updated);
    return statusFromApi(updated);
  },

  /** Status → Escalated; owner → auto-assigned on Ecomdy's side. The partner can still view it and add notes. */
  async escalate(id: ID, note: string): Promise<Conversation> {
    await sendHeld(id);
    const c = await api.escalateToEcomdy(me, id, note);
    autoAssign(c);
    if (c.escalation) logEvent(id, { kind: "escalated", at: c.escalation.at });
    track("escalated", c);
    return statusFromApi(c);
  },

  /** Status → Solved. Only after at least one real reply (a question from "Ask for more info" doesn't count). */
  async solve(request: Conversation): Promise<Undoable> {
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
    await settle(c);
    await api.decideAppeal(me, c.appealId, { unblock: false, reason });
    const updated = await api.getConversationForAdmin(me, c.id);
    track("kept_blocked", updated);
    return statusFromApi(updated);
  },

  /**
   * Ecomdy → partner, with a reason the partner team sees ("Sent back to your team" banner).
   * It goes back to the person who escalated it. Auto-escalated ones (or if that person can't own requests any more)
   * are auto-assigned on the partner's side.
   * Ecomdy can't see it any more afterwards (privacy rule).
   */
  async sendBack(c: Conversation, reason: string): Promise<void> {
    await settle(c);
    const auto = c.escalation?.note === AUTO_LATE_NOTE;
    const escalatedBy = c.escalation?.agentId;
    const partnerId = c.partnerId;
    const back = await api.sendBackToPartner(me, c.id, reason);
    if (back?.escalation) logEvent(c.id, { kind: "sent_back", at: back.escalation.at });
    track("sent_back", back ?? c);
    if (partnerId) {
      let owner: ID;
      if (!auto && escalatedBy && !isRemoved(escalatedBy)) {
        owner = escalatedBy;
        setOwner(c.id, { agentId: owner, assignedBy: "auto" });
      } else {
        owner = autoAssign({ ...(back ?? c), handledBy: "partner" }).agentId;
      }
      logEvent(c.id, { kind: "assigned", at: new Date().toISOString(), agentId: owner });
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
