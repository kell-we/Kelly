/**
 * THE PART TO SWAP for the real Claude API (see README.md). The panel only knows this function and its events.
 * Today it's a simulation: the answer comes from answers.ts, and this file only adds the waiting and the typing.
 */
import { findAnswer, followUps, type Memory, type Past } from "./answers";
import type { EdevRequest } from "./request";

export interface EdevQuestion {
  /** Everything on the page about the open request. */
  request: EdevRequest;
  question: string;
  /** Text the person highlighted, or null. */
  quote: string | null;
  /** This request's chat so far, oldest first. */
  history: Past[];
  /** Stopped by the Stop button. */
  signal: AbortSignal;
  /** Reduced motion: whole texts at once instead of typing. */
  instant: boolean;
}

export type EdevEvent =
  /** A step card. The one before it is finished. */
  | { type: "step"; label: string }
  /** The next words of the answer. The first one ends the steps. */
  | { type: "text"; text: string }
  /** The next words of "Reply you can send". */
  | { type: "reply"; text: string }
  /** Questions to show as buttons under the answer. */
  | { type: "buttons"; questions: string[] }
  /** Small follow-up buttons ("Shorter"), asked as they are. Only the newest answer shows them. */
  | { type: "followUps"; questions: string[] }
  /** Simulation only: lets "shorter" or "in Vietnamese" change the last answer. */
  | { type: "memory"; memory: Memory };

export async function* askEdev({ request, question, quote, history, signal, instant }: EdevQuestion): AsyncGenerator<EdevEvent> {
  const answer = findAnswer(request, question, quote, history);
  if (answer.memory) yield { type: "memory", memory: answer.memory };

  // The wait: 2 to 3 seconds in total, split a little differently each time.
  const labels = ["Reading the request", quote ? "Reading the highlighted text" : "Checking the notes", "Writing the answer"];
  const shares = labels.map(() => between(0.8, 1.2));
  const total = between(2100, 2800);
  for (const [i, label] of labels.entries()) {
    yield { type: "step", label };
    await wait((total * shares[i]) / shares.reduce((a, b) => a + b), signal);
  }

  yield* type("text", answer.text, signal, instant);
  if (answer.reply) {
    if (!instant) await wait(between(200, 320), signal);
    yield* type("reply", answer.reply, signal, instant);
  }
  if (answer.buttons) yield { type: "buttons", questions: answer.buttons };
  yield { type: "followUps", questions: followUps(request, question, answer, history) };
}

/** A few words at a time, with a small breath after a comma and a longer one after a sentence. */
async function* type(kind: "text" | "reply", text: string, signal: AbortSignal, instant: boolean): AsyncGenerator<EdevEvent> {
  if (instant) { yield { type: kind, text }; return; }
  const words = text.match(/\S+\s*/g) ?? [];
  for (let i = 0; i < words.length;) {
    const size = 1 + Math.floor(Math.random() * 3);
    const chunk = words.slice(i, i + size).join("");
    i += size;
    yield { type: kind, text: chunk };
    await wait(/[.!?]["”]?\s*$/.test(chunk) ? between(130, 230) : /[,:;]\s*$/.test(chunk) ? between(80, 130) : between(45, 95), signal);
  }
}

const between = (min: number, max: number) => min + Math.random() * (max - min);

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const stop = () => { window.clearTimeout(timer); reject(signal.reason); };
    const timer = window.setTimeout(() => { signal.removeEventListener("abort", stop); resolve(); }, ms);
    signal.addEventListener("abort", stop, { once: true });
  });
}
