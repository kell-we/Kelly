/**
 * The Ctrl+K search (components/SearchBar): finds requests and appeals by whatever someone remembers.
 * It gets the same rows as the tables (layout/Shell), already cut down to what this side may see.
 *
 * How a word matches, best first: request number · title · customer · partner · product, status, urgency · chat.
 * Every word must match somewhere (small words like "my" or "the" only help the order). A word also matches:
 * - the start of a word, or 3+ letters inside one ("susp", "pend");
 * - words that mean the same (MEANS: "banned" finds "suspended");
 * - a small typo ("apeal"), but only when nothing matches it as typed, so typos never add noise.
 * Order: the worst-matching word decides the group; in a group open ones come before solved ones.
 */
import type { Conversation } from "@shared/types";
import { byUrgency, statusLabel, type InboxRow } from "./requests";
import { urgencyLabel } from "./urgencyRules";

export interface SearchEntry { c: Conversation; row: InboxRow; /** "" on partner screens for Ecomdy's own name: never shown there. */ partner: string }
/** A piece of text and which parts of it to show in bold. */
export interface Marked { text: string; marks: [number, number][] }
export interface Hit {
  entry: SearchEntry;
  rank: number;
  title: Marked;
  /** Why it's here when title, number and email don't show it: the piece of the chat, or the partner / product. */
  chat?: Marked;
  because?: string;
}

// ---------- Words ----------

interface Token { w: string; from: number; to: number }
/** Lower case, no accents, same length as the text (so positions still fit). */
const fold = (text: string) => [...text.normalize("NFC")].map((ch) => {
  const f = ch.normalize("NFD")[0].toLowerCase().replace("đ", "d");
  return f.length === ch.length ? f : ch;
}).join("");

/** "top-up", "top up", "topup", "topped up" are one word. "top-u" while typing too. */
const WORD = /top(?:ped|ping)?[\s-]?ups?(?![\p{L}\p{N}])|[\p{L}\p{N}]+/gu;
const seen = new Map<string, Token[]>();
function tokens(text: string): Token[] {
  let list = seen.get(text);
  if (!list) {
    list = [...fold(text).matchAll(WORD)].map((m) => ({ w: /^top(ped|ping)?[\s-]?ups?$/.test(m[0]) ? "topup" : m[0], from: m.index, to: m.index + m[0].length }));
    if (seen.size > 5000) seen.clear();
    seen.set(text, list);
  }
  return list;
}

/** Only help the order: "how do i ...", "my card was ...". */
const SMALL = new Set("a am an and are as at be but by can did do does for from has have how i if in is it its me my no not of on or our please so that the their there this to was we were what when where which who why will with you your".split(" "));

/**
 * Everyday words → the words requests use. Both sides are the start of a word ("suspen" = suspended, suspension);
 * 3 letters or fewer must be the whole word ("ban", not "bank").
 */
const MEANS: [string, string][] = [
  ["ban banned unban block unblock suspen disable locked freez frozen restrict deactivat closed", "block suspend disable restrict"],
  ["refund reimburs return", "refund charg billing invoice"],
  ["money cash funds", "refund money charg billing balance paid topup payment"],
  ["pay paid payment paying deposit recharge", "topup payment charg card paid transfer"],
  ["charge overcharg fee cost price", "charg billing invoice refund"],
  ["bill billing invoice receipt", "invoice receipt billing"],
  ["done finish complete resolve fixed closed answered", "solved"],
  ["new unanswered", "open"],
  ["broken error fail crash reject declin bug", "fail declin error reject"],
  ["missing lost gone disappear vanish", "missing showing reflected"],
  ["stuck pending slow delay", "stuck pending review missing"],
  ["asap important critical emergency priority", "urgent"],
  ["overdue delayed", "late"],
  ["login logout signin password", "logging login password"],
  ["staff colleague member coworker user", "teammate"],
  ["report stats statistic analytic", "report"],
  ["tracking conversion", "tracking pixel"],
  ["appeal contest dispute", "appeal"],
  ["duplicate double twice", "twice"],
  ["dead stopped paused", "stopped"],
].map(([a, b]) => [a, b] as [string, string]);
const GROUPS = MEANS.map(([from, to]) => ({ from: from.split(" "), to: to.split(" ") }));

/** Is this typed word one of the group's words, or an ending of one, or most of one (still typing)? */
const isOne = (typed: string, stem: string) =>
  typed === stem || (stem.length > 3 && ((typed.startsWith(stem) && typed.length - stem.length <= 4) || (typed.length > 3 && stem.startsWith(typed))));
const sameMeaning = (typed: string) => [...new Set(GROUPS.filter((g) => g.from.some((x) => isOne(typed, x))).flatMap((g) => g.to))];

const singular = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

/** Letters to add, drop, change or swap to get from a to b. Stops counting above `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    [before, prev] = [prev, row];
  }
  return prev[b.length];
}

/** The word(s) someone meant, from the words that exist. Also while it's half typed. Same first letter only. */
function corrections(typed: string, words: Iterable<string>): string[] {
  if (typed.length < 4 || /\d/.test(typed)) return [];
  const max = typed.length >= 8 ? 2 : 1;
  let best = max, found: string[] = [];
  for (const w of new Set(words)) {
    if (w[0] !== typed[0] || w.length < 4) continue;
    const d = Math.min(...[w, w.slice(0, typed.length), w.slice(0, typed.length + 1)].map((x) => distance(typed, x, max)));
    if (d < best) { best = d; found = [w]; } else if (d === best) found.push(w);
  }
  return found.slice(0, 4);
}

// ---------- One word against one request ----------

/** Lower = better. The tens are the groups. */
const RANK = { number: 0, numberStart: 6, title: 10, titleMeans: 12, titleInside: 14, customer: 20, partner: 22, kind: 24, field: 30, fieldMeans: 33, chat: 40, chatMeans: 43, chatInside: 46 } as const;

interface Term { typed: string; words: string[]; means: string[]; small: boolean; number: string | null }
interface Found { rank: number; where: "number" | "title" | "customer" | "partner" | "product" | "other" | "chat"; message?: number }

const starts = (list: Token[], words: string[]) => list.filter((t) => words.some((w) => t.w.startsWith(w)));
/** Digits must match a whole word: "3" isn't "30". */
const literal = (list: Token[], term: Term) => (/^\d+$/.test(term.typed) ? list.filter((t) => t.w === term.typed) : starts(list, term.words));
const inside = (list: Token[], term: Term) => (term.typed.length < 3 || /^\d+$/.test(term.typed) ? [] : list.filter((t) => term.words.some((w) => t.w.includes(w))));

/** The email's own words, without the ending (".com" would match everyone). */
const emailWords = (email: string) => tokens(email.replace(/\.[a-z]+$/i, ""));
const requestNumber = (id: string) => id.replace(/^\D+/, "");

function find(e: SearchEntry, term: Term): Found | null {
  const { row, c } = e;
  if (term.number !== null) {
    const n = requestNumber(row.id);
    if (n === term.number) return { rank: RANK.number, where: "number" };
    if (n.startsWith(term.number)) return { rank: RANK.numberStart, where: "number" };
    if (term.typed !== term.number) return null; // "c-29" is only ever a number
  }
  if (term.typed.includes("@")) return row.email.toLowerCase().includes(term.typed) ? { rank: RANK.customer, where: "customer" } : null;
  const title = tokens(row.title);
  if (literal(title, term).length) return { rank: RANK.title, where: "title" };
  if (starts(title, term.means).length) return { rank: RANK.titleMeans, where: "title" };
  if (inside(title, term).length) return { rank: RANK.titleInside, where: "title" };
  const email = emailWords(row.email);
  if (literal(email, term).length || inside(email, term).length) return { rank: RANK.customer, where: "customer" };
  if (literal(tokens(e.partner), term).length) return { rank: RANK.partner, where: "partner" };
  if (literal(tokens(row.isAppeal ? "appeal" : "request"), term).length) return { rank: RANK.kind, where: "other" };
  const product = tokens(row.productName);
  const state = tokens(`${statusLabel[row.status]} ${row.done ? "" : "open"} ${urgencyLabel[row.urgency]} ${row.overdue && !row.done ? "late" : ""}`);
  if (literal(product, term).length) return { rank: RANK.field, where: "product" };
  if (literal(state, term).length) return { rank: RANK.field, where: "other" };
  if (starts(state, term.means).length) return { rank: RANK.field, where: "other" };
  if (starts(product, term.means).length) return { rank: RANK.fieldMeans, where: "product" };
  const chat = (rank: number, match: (l: Token[]) => Token[]): Found | null => {
    const i = c.messages.findIndex((m) => match(tokens(m.text)).length > 0);
    return i < 0 ? null : { rank, where: "chat", message: i };
  };
  return chat(RANK.chat, (l) => literal(l, term)) ?? chat(RANK.chatMeans, (l) => starts(l, term.means)) ?? chat(RANK.chatInside, (l) => inside(l, term));
}

/** The parts of a text the typed words match, whole words, for bold. */
function marked(text: string, terms: Term[]): Marked {
  const list = tokens(text);
  const hit = new Set(terms.filter((t) => !t.small).flatMap((t) => {
    const own = literal(list, t);
    const means = own.length ? own : starts(list, t.means);
    return means.length ? means : inside(list, t);
  }));
  return { text, marks: list.filter((t) => hit.has(t)).map((t) => [t.from, t.to]) };
}

/** A short piece of a long message, starting a little before the match so the match is always in view. */
function piece(text: string, terms: Term[]): Marked {
  const first = marked(text, terms).marks[0]?.[0] ?? 0;
  const from = first <= 24 ? 0 : text.indexOf(" ", first - 20) + 1;
  return marked(`${from > 0 ? "…" : ""}${text.slice(from).replace(/\s+/g, " ")}`, terms);
}

// ---------- Search ----------

function read(query: string): Term[] {
  const clean = fold(query).replace(/\btop[\s-]+u$/, "topu").trim();
  const list: { typed: string; number: string | null }[] = [];
  const rest = clean
    .replace(/(^|\s)(#?c-?(\d+)|#(\d+))(?=\s|$)/g, (_, _s, all: string, a?: string, b?: string) => { list.push({ typed: all, number: a ?? b ?? null }); return " "; })
    .replace(/\S*@\S*/g, (w) => { if (w.length > 1) list.push({ typed: w, number: null }); return " "; });
  for (const t of tokens(rest)) list.push({ typed: t.w, number: /^\d+$/.test(t.w) ? t.w : null });
  const allSmall = list.every((t) => SMALL.has(t.typed));
  return list.map(({ typed, number }) => ({
    typed, number, small: !allSmall && SMALL.has(typed),
    words: [...new Set([typed, singular(typed)])], means: SMALL.has(typed) ? [] : sameMeaning(typed),
  }));
}

export interface Search {
  hits: Hit[];
  /** How well a page or action name matches: 0 = it's the name (or its start), 1 = a word in it, null = no. */
  name: (label: string) => 0 | 1 | null;
}

/** `names`: page and action names, so typos in those are understood too. */
export function search(entries: SearchEntry[], query: string, names: string[]): Search {
  const terms = read(query);
  const label = (text: string) => {
    const words = tokens(text);
    const needed = terms.filter((t) => !t.small);
    if (!needed.length || needed.some((t) => t.typed.length < 2)) return null;
    if (!needed.every((t) => starts(words, t.words).length > 0)) return null;
    return starts(words.slice(0, 1), needed[0].words).length ? 0 : 1;
  };
  // Nothing matches a word as typed: try what was probably meant.
  let known: string[] | null = null;
  for (const t of terms) {
    if (t.number !== null || t.typed.includes("@") || entries.some((e) => find(e, t)) || names.some((n) => starts(tokens(n), t.words).length)) continue;
    known ??= [...names.flatMap((n) => tokens(n)), ...entries.flatMap((e) => [...tokens(e.row.title), ...emailWords(e.row.email), ...tokens(e.partner), ...tokens(e.row.productName), ...tokens(statusLabel[e.row.status])]),
      ...["appeal", "urgent", "normal"].flatMap(tokens)].map((x) => x.w).concat(GROUPS.flatMap((g) => g.from));
    const meant = corrections(t.typed, known);
    if (meant.length) { t.words = [...new Set(meant.flatMap((w) => [w, singular(w)]))]; t.means = [...new Set(meant.flatMap(sameMeaning))]; }
  }
  const phrase = tokens(query).map((t) => t.w).join(" ");
  const hits = entries.flatMap((entry): (Hit & { sum: number })[] => {
    const found = terms.map((t) => ({ t, f: find(entry, t) }));
    if (!terms.length || found.some(({ t, f }) => !t.small && !f)) return [];
    const main = found.filter(({ t }) => !t.small).map(({ f }) => f!);
    const worst = main.reduce((a, b) => (b.rank > a.rank ? b : a));
    // A small word that isn't in the title or the customer ("an" in "an nguyen"): a step down inside the group.
    const missed = found.some(({ t, f }) => t.small && (!f || f.rank >= RANK.partner)) ? 5 : 0;
    const whole = main.length > 1 && ` ${tokens(entry.row.title).map((x) => x.w).join(" ")}`.includes(` ${phrase}`);
    const chat = main.find((f) => f.where === "chat");
    return [{
      entry, rank: whole ? 8 : worst.rank + missed, sum: main.reduce((n, f) => n + f.rank, 0),
      title: marked(entry.row.title, terms),
      chat: chat ? piece(entry.c.messages[chat.message!].text, terms) : undefined,
      because: worst.where === "partner" ? entry.partner : worst.where === "product" ? entry.row.productName : undefined,
    }];
  });
  hits.sort((a, b) => a.rank - b.rank || Number(a.entry.row.done) - Number(b.entry.row.done) || a.sum - b.sum || byUrgency(a.entry.row, b.entry.row));
  return { hits, name: label };
}
/** Bold the typed words in a short text (the email, the number line). */
export const markIn = (text: string, query: string): Marked => marked(text, read(query));

// ---------- Recent: the last requests this person opened (this browser, ids only) ----------

const KEEP = 5;
const keyOf = (agentId: string) => `admin-recent-${agentId}`;
export function recentIds(agentId: string): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(keyOf(agentId)) ?? "[]");
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}
export function addRecent(agentId: string, id: string) {
  try { localStorage.setItem(keyOf(agentId), JSON.stringify([id, ...recentIds(agentId).filter((x) => x !== id)].slice(0, KEEP))); } catch { /* private mode: no recents */ }
}
