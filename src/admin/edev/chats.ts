/**
 * The chats with eDev: one per request, kept while the person is signed in (not after a refresh).
 * They live outside the panel, so closing it or opening another request never loses an answer.
 */
import { useSyncExternalStore } from "react";
import type { ID } from "@shared/types";
import { prefersReducedMotion } from "../lib/motion";
import { getSession, type Session } from "../lib/sessionStore";
import type { Memory } from "./answers";
import { askEdev } from "./askEdev";
import type { EdevRequest } from "./request";

export interface Turn {
  id: number;
  question: string;
  quote: string | null;
  steps: string[];
  /** "steps" = the cards · "typing" · "done" · "stopped" by the person · "failed" (a real API can fail). */
  state: "steps" | "typing" | "done" | "stopped" | "failed";
  /** How long the wait before the answer really was. */
  seconds: number | null;
  text: string;
  reply: string;
  /** Where the newest words start, so only those fade in. */
  textFrom: number;
  replyFrom: number;
  buttons: string[];
  followUps: string[];
  memory?: Memory;
}

const NONE: Turn[] = [];
let chats = new Map<ID, Turn[]>();
let running = new Map<ID, AbortController>();
let noticeSeen = false;
let nextId = 1;
/** Who the chats belong to. Every sign-in makes a new session, so everything starts fresh. */
let signedIn: Session | null = getSession();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

function checkSignIn() {
  if (signedIn === getSession()) return;
  signedIn = getSession();
  running.forEach((c) => c.abort());
  chats = new Map();
  running = new Map();
  noticeSeen = false;
}

export const useChat = (id: ID): Turn[] => useSyncExternalStore(subscribe, () => { checkSignIn(); return chats.get(id) ?? NONE; });

/** "This is a demo": once per sign-in. A refresh shows it again, because this isn't saved anywhere. */
export const useNoticeSeen = (): boolean => useSyncExternalStore(subscribe, () => { checkSignIn(); return noticeSeen; });
export function closeNotice() {
  if (noticeSeen) return;
  noticeSeen = true;
  changed();
}

export const isAnswering = (turns: Turn[]) => ["steps", "typing"].includes(turns.at(-1)?.state ?? "");

export async function ask(id: ID, request: EdevRequest, question: string, quote: string | null) {
  checkSignIn();
  const before = chats.get(id) ?? NONE;
  if (isAnswering(before)) return;
  closeNotice();
  const stop = new AbortController();
  running.set(id, stop);
  let turn: Turn = { id: nextId++, question, quote, steps: [], state: "steps", seconds: null, text: "", reply: "", textFrom: 0, replyFrom: 0, buttons: [], followUps: [] };
  const update = (patch: Partial<Turn>) => {
    if (stop.signal.aborted && running.get(id) !== stop) return; // signed out meanwhile
    turn = { ...turn, ...patch };
    chats.set(id, [...before, turn]);
    changed();
  };
  update({});
  const started = performance.now();
  const startTyping = () => (turn.state === "steps" ? { state: "typing" as const, seconds: Math.max(1, Math.round((performance.now() - started) / 1000)) } : {});
  try {
    const history = before.map((t) => ({ question: t.question, text: t.text, reply: t.reply || undefined, memory: t.memory }));
    for await (const e of askEdev({ request, question, quote, history, signal: stop.signal, instant: prefersReducedMotion() })) {
      if (stop.signal.aborted) break;
      if (e.type === "step") update({ steps: [...turn.steps, e.label] });
      else if (e.type === "text") update({ ...startTyping(), text: turn.text + e.text, textFrom: turn.text.length });
      else if (e.type === "reply") update({ ...startTyping(), reply: turn.reply + e.text, replyFrom: turn.reply.length });
      else if (e.type === "buttons") update({ buttons: e.questions });
      else if (e.type === "followUps") update({ followUps: e.questions });
      else update({ memory: e.memory });
    }
    update({ state: stop.signal.aborted ? "stopped" : "done" });
  } catch {
    update({ state: stop.signal.aborted ? "stopped" : "failed" });
  } finally {
    if (running.get(id) === stop) running.delete(id);
  }
}

/** The Stop button. The text so far stays. */
export const stopAnswer = (id: ID) => running.get(id)?.abort();
