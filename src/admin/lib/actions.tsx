/**
 * What the signed-in person can do with a request, and doing it. The lists, the preview panel, the right-click menu,
 * the bulk bar, the request page and Ctrl+K all use this one file, so they follow the same rules and say the same words.
 *
 * Rules (unchanged):
 * - Only the side handling a request can act on it. Solved requests and decided appeals: nothing to do.
 * - Owner: only the team leader can change it, with a reason. "Assign to me" is the same thing, so it's leader only too.
 * - Urgency: anyone on the side handling it, with a reason.
 * - Solve: after at least one real reply. Never on appeals (they end with Unblock / Keep block).
 *
 * No "are you sure?" for these: each shows a toast with Undo for 5 seconds.
 */
import type { Conversation, ID } from "@shared/types";
import { canAct } from "./adminApi";
import { closeToast, showToast } from "../components/Toasts";
import { me } from "./me";
import { isTeamLeader, ownerOf } from "./owners";
import { requestStatus } from "./requests";
import { hasRealReply, requests, type Undoable } from "./store";
import { changeUrgency, urgencyLabel, type Urgency } from "./urgencyRules";

export interface Can {
  urgency: boolean;
  /** Team leader: give it to someone else. */
  reassign: boolean;
  assignMe: boolean;
  /** Solve belongs on this request (it may still be off: see solveOff). */
  solve: boolean;
  /** Why Solve is off right now. */
  solveOff?: string;
}

export function can(c: Conversation): Can {
  const active = canAct(me, c) && requestStatus(c) !== "solved";
  const reassign = active && isTeamLeader(me);
  const solve = active && !c.appealId;
  return {
    urgency: active,
    reassign,
    assignMe: reassign && ownerOf(c).agentId !== me.agentId,
    solve,
    solveOff: solve && !hasRealReply(c) ? "Reply to the customer first" : undefined,
  };
}

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");
export const showError = (e: unknown) => showToast({ kind: "error", content: errorText(e) });

/** One Undo per request and kind: a newer action replaces the older one's toast, so Undo never jumps back two steps. */
const openToasts = new Map<string, number>();
function undoToast(kind: string, ids: ID[], text: string, undone: string, undo: () => void, onGone?: () => void): number {
  const keys = ids.map((id) => `${kind}:${id}`);
  for (const k of keys) { const old = openToasts.get(k); if (old !== undefined) closeToast(old); }
  const toast = showToast({
    kind: "ok", content: text, onGone,
    action: { label: "Undo", onClick: () => { undo(); showToast({ kind: "ok", content: undone }); } },
  });
  keys.forEach((k) => openToasts.set(k, toast));
  return toast;
}

const nameOf = (cs: Conversation[]) => (cs.length === 1 ? `#${cs[0].id}` : `${cs.length} requests`);
const undoAll = (list: Undoable[]) => () => [...list].reverse().forEach((u) => u.undo());

/** Runs `run` on each request in turn. The ones that worked stay done; the first problem is shown. */
async function each(cs: Conversation[], run: (c: Conversation) => Promise<Undoable>) {
  const done: { c: Conversation; u: Undoable }[] = [];
  let problem: unknown = null;
  for (const c of cs) {
    try { done.push({ c, u: await run(c) }); } catch (e) { problem ??= e; }
  }
  return { done, problem };
}

/** Solves every request that can be solved. `skipped`: how many of the selected ones couldn't be (bulk). Returns the solved ids. */
export async function solveRequests(cs: Conversation[], skipped = 0): Promise<ID[]> {
  const { done, problem } = await each(cs, (c) => requests.solve(c));
  if (problem) showError(problem);
  if (done.length) {
    const solved = done.map((d) => d.c);
    const note = skipped ? ` ${skipped} skipped: reply to the customer first.` : "";
    undoToast("solve", solved.map((c) => c.id), `${nameOf(solved)} solved.${note}`, `${nameOf(solved)} ${solved.length === 1 ? "is" : "are"} open again.`, undoAll(done.map((d) => d.u)));
  }
  return done.map((d) => d.c.id);
}

/** Assign to me, Reassign and the bulk "Assign to…". Throws if none worked, so the dialog can show why. */
export async function assignRequests(cs: Conversation[], agentId: ID, firstName: string, reason: string): Promise<void> {
  const { done, problem } = await each(cs, (c) => requests.reassign(c, agentId, reason));
  if (!done.length) throw problem ?? new Error("Nothing to reassign.");
  if (problem) showError(problem);
  const moved = done.map((d) => d.c);
  undoToast("owner", moved.map((c) => c.id),
    agentId === me.agentId ? `${nameOf(moved)} assigned to you.` : `${nameOf(moved)} assigned to ${firstName}. They get a notification.`,
    `Undone. ${nameOf(moved)} ${moved.length === 1 ? "is back with its last owner" : "are back with their last owners"}.`,
    undoAll(done.map((d) => d.u)));
}

export function setUrgency(c: Conversation, to: Urgency, reason: string): void {
  const undo = changeUrgency(c, to, reason, me.agentId);
  undoToast("urgency", [c.id], `#${c.id} is now ${urgencyLabel[to]}. The reply time follows it.`, `Undone. #${c.id} has its old urgency back.`, undo);
}

/** Words that promise the customer more to come. Solving after one of these leaves a promise unkept, so the toast says so. */
const FOLLOW_UP = /\b(update you|get back|within|follow[ -]?up)\b/i;

/** Send reply / Send & solve. The customer gets it when the Undo time is up (lib/store "Replies on hold"). */
export async function sendReply(c: Conversation, text: string, solve: boolean, to: string): Promise<void> {
  const held = await requests.reply(c, text, solve);
  const promise = solve ? FOLLOW_UP.exec(text)?.[0] : undefined;
  let timeUp = false; // then the toast fades out by itself
  const send = () => { timeUp = true; held.send().catch((e) => showToast({ kind: "error", content: `The reply on #${c.id} wasn't sent. ${errorText(e)} Your text is back in the reply box.` })); };
  const toast = undoToast("reply", [c.id],
    solve ? `Reply sent to ${to}. Request solved.${promise ? ` It says “${promise}”: undo if you still need to follow up.` : ""}` : `Reply sent to ${to}.`,
    "Reply not sent. Your text is back in the reply box.", held.undo, send);
  // Another action on this request sends the reply early: Undo goes at once.
  held.onSending(() => { if (!timeUp) closeToast(toast); });
}
