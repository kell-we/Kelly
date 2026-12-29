/**
 * What the signed-in person can do with a request, and doing it. The lists, the preview panel, the row menu,
 * the bulk bar, the request page and Ctrl+K all use this one file, so they follow the same rules and say the same words.
 *
 * Rules (unchanged):
 * - Solved requests and decided appeals: nothing to do.
 * - Owner: given automatically (lib/owners). Reassign is for exceptions (a wrong match, someone on leave): Team leader only
 *   (Ecomdy's, or the partner company's), within their own team, with a reason.
 * - Urgency: anyone. It changes at once, with Undo.
 * - Escalate: a partner, on its own open requests. Send back: Ecomdy, on requests a partner escalated. Both need a note.
 *   Never on appeals: whoever placed the block decides (lib/store moves them to Ecomdy when the partner has nobody active).
 * - Solve: after at least one real reply. Never on appeals (they end with Unblock / Keep block).
 *
 * No "are you sure?" for these: each shows a toast with Undo for 5 seconds.
 */
import type { Conversation, ID } from "@shared/types";
import { canAct } from "./adminApi";
import { closeToast, showToast } from "../components/Toasts";
import { logEvent } from "./chatEvents";
import { me } from "./me";
import { isTeamLeader } from "./owners";
import { isEscalated, requestStatus } from "./requests";
import { prefersReducedMotion } from "./motion";
import { isSolving, setSolvePhase, SOLVE_MS } from "./solving";
import { hasRealReply, holdStatus, releaseStatus, requests, type Undoable } from "./store";
import { greenMoment, lap, wait } from "./work";
import { changeUrgency, urgencyLabel, urgencyOf, type Urgency } from "./urgencyRules";

export interface Can {
  urgency: boolean;
  /** Team leader: give it to someone else. */
  reassign: boolean;
  /** Solve belongs on this request (it may still be off: see solveOff). */
  solve: boolean;
  /** Why Solve is off right now. */
  solveOff?: string;
  /** Partner → Ecomdy. */
  escalate: boolean;
  /** Ecomdy → the partner it came from. */
  sendBack: boolean;
}

export function can(c: Conversation): Can {
  const active = canAct(me, c) && requestStatus(c) !== "solved";
  const reassign = active && isTeamLeader(me);
  const solve = active && !c.appealId;
  return {
    urgency: active,
    reassign,
    solve,
    solveOff: solve && !hasRealReply(c) ? "Reply to the customer first" : undefined,
    escalate: active && me.side === "partner" && !c.appealId,
    sendBack: active && me.side === "ecomdy" && isEscalated(c) && !c.appealId,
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

const rowOf = (id: ID) => document.querySelector<HTMLElement>(`tr[data-row="${CSS.escape(id)}"]`);

/**
 * Solves every request that can be solved. `skipped`: how many of the selected ones couldn't be (bulk). Returns the solved ids.
 * Saving starts right away. In a table the row plays its animation first (lib/solving), on the request page the Solve
 * button does; the row or page, the numbers and the toast then change together. In Split they change as soon as it's saved.
 */
export async function solveRequests(requested: Conversation[], skipped = 0): Promise<ID[]> {
  const cs = requested.filter((c) => !isSolving(c.id)); // no double clicks
  if (!cs.length) return [];
  const all = cs.map((c) => c.id);
  const inTable = all.some((id) => rowOf(id));
  const animate = inTable || all.some((id) => document.querySelector(`[data-solve-button="${CSS.escape(id)}"]`));
  const still = prefersReducedMotion();
  setSolvePhase(all, "saving");
  if (animate) holdStatus(all);
  const oneLap = animate ? lap() : null;
  const { done, problem } = await each(cs, (c) => requests.solve(c));
  const ids = done.map((d) => d.c.id);
  const failed = all.filter((id) => !ids.includes(id));
  if (failed.length) {
    setSolvePhase(failed, null);
    releaseStatus(failed);
    showError(new Error(`Couldn't solve ${failed.length === 1 ? `#${failed[0]}` : `${failed.length} requests`}. ${errorText(problem)}`));
  }
  if (animate && ids.length) {
    await oneLap;
    setSolvePhase(ids, "done");
    await greenMoment();
    if (inTable && !still) {
      setSolvePhase(ids, "fading");
      await wait(SOLVE_MS.fade);
    }
    moveFocusOff(ids); // before the content is hidden: a hidden element loses focus
    if (inTable && !still) {
      const rows = ids.flatMap((id) => rowOf(id) ?? []);
      for (const row of rows) row.style.setProperty("--row-h", `${row.offsetHeight}px`);
      setSolvePhase(ids, "closing");
      await wait(SOLVE_MS.close);
    }
  }
  setSolvePhase(ids, null);
  if (animate) releaseStatus(ids);
  if (done.length) {
    const solved = done.map((d) => d.c);
    const note = skipped ? ` ${skipped} skipped: reply to the customer first.` : "";
    undoToast("solve", solved.map((c) => c.id), `${solved.length === 1 ? "Request" : nameOf(solved)} solved${note && `.${note}`}`, `${nameOf(solved)} ${solved.length === 1 ? "is" : "are"} open again.`, undoAll(done.map((d) => d.u)));
  }
  return done.map((d) => d.c.id);
}

/** Keyboard: focus was in a row that's leaving, so it goes to the next row that stays (or the one before). */
function moveFocusOff(leaving: ID[]) {
  const from = document.activeElement?.closest<HTMLElement>("tr[data-row]");
  if (!from || !leaving.includes(from.dataset.row!)) return;
  const rows = [...document.querySelectorAll<HTMLElement>("tr[data-row]")];
  const i = rows.indexOf(from);
  [...rows.slice(i + 1), ...rows.slice(0, i).reverse()].find((r) => !leaving.includes(r.dataset.row!))?.focus({ preventScroll: true });
}

/** Reassign, one request or several. Throws if none worked, so the dialog can show why. */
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

export function setUrgency(cs: Conversation[], to: Urgency): void {
  // Each change is a line in the request's chat timeline (admins only). Undo takes the line out again.
  const undo = cs.map((c) => {
    const unlog = logEvent(c.id, { kind: "urgency", at: new Date().toISOString(), agentId: me.agentId, from: urgencyOf(c).urgency, to });
    const back = changeUrgency(c, to, me.agentId);
    return { undo: () => { unlog(); back(); } };
  });
  const one = cs.length === 1;
  undoToast("urgency", cs.map((c) => c.id), `${nameOf(cs)} ${one ? "is" : "are"} now ${urgencyLabel[to]}. The reply time follows it.`,
    `Undone. ${nameOf(cs)} ${one ? "has its" : "have their"} old urgency back.`, undoAll(undo));
}

/** Words that promise the customer more to come. Solving after one of these leaves a promise unkept, so the toast says so. */
const FOLLOW_UP = /\b(update you|get back|within|follow[ -]?up)\b/i;

/**
 * Send reply / Send & solve. The reply is in the chat at once; the toast with Undo shows as soon as it's saved. The customer
 * gets it when the Undo time is up (lib/store "Replies on hold"). Send & solve: the request turns Solved only after the
 * button's green moment (`saved`: lib/work), so the page stays as it is until then.
 */
export async function sendReply(c: Conversation, text: string, solve: boolean, to: string, saved: () => Promise<void>): Promise<void> {
  if (solve) holdStatus([c.id]);
  try {
    const held = await requests.reply(c, text, solve);
    let stop = () => {};
    const undone = new Promise<void>((r) => { stop = r; }); // Undo while the button still plays: it stops there
    const promise = solve ? FOLLOW_UP.exec(text)?.[0] : undefined;
    let timeUp = false; // then the toast fades out by itself
    const send = () => { timeUp = true; held.send().catch((e) => showToast({ kind: "error", content: `The reply on #${c.id} wasn't sent. ${errorText(e)} Your text is back in the reply box.` })); };
    const toast = undoToast("reply", [c.id],
      solve ? `Reply sent to ${to}. Request solved.${promise ? ` It says “${promise}”: undo if you still need to follow up.` : ""}` : `Reply sent to ${to}.`,
      "Reply not sent. Your text is back in the reply box.", () => { held.undo(); stop(); }, send);
    // Another action on this request sends the reply early: Undo goes at once.
    held.onSending(() => { if (!timeUp) closeToast(toast); });
    await Promise.race([saved(), undone]);
  } finally {
    if (solve) releaseStatus([c.id]);
  }
}
