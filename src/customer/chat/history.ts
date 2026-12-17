import type { Item, Step } from "./engine";

/**
 * Chat history, saved in this browser only (supervisor, 2026-12-11: "store the history in the machine", no
 * sign-in). Nothing leaves the device; clearing the browser or using another device starts fresh.
 * Emails are never stored in full: the chat only keeps a masked copy (k•••@gmail.com).
 */
export interface SavedChat {
  id: string;
  /** What the customer first asked, rephrased (chatTitle). */
  title: string;
  updatedAt: number;
  items: Item[];
  step: Step;
  conversationId: string | null;
  /** A team reply arrived while the customer was in another chat or away, and they haven't opened it yet. */
  unread?: boolean;
}

const KEY = "hidy.chats";
const MAX = 30; // oldest chats drop off after this

export function loadChats(): SavedChat[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(list)) return [];
    // Titles are made fresh from the first question each time, so chats saved before chatTitle existed
    // (or before its rules change) show the rephrased title too.
    return (list as SavedChat[]).map((c) => {
      const first = c.items?.find((it) => it.kind === "msg" && it.from === "customer");
      return first && first.kind === "msg" ? { ...c, title: chatTitle(first.text) } : c;
    });
  } catch {
    return [];
  }
}

/** Saves the list, newest first. Quietly does nothing if storage is full or blocked (private mode). */
export function storeChats(list: SavedChat[]): void {
  try {
    // JSON drops functions (a failed message's "Try again"), so only plain data is stored.
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* storage unavailable: history just isn't kept */
  }
}

/**
 * Chat title in proper terms (user, 2026-12-16): rephrases what the customer typed, e.g. "top up" → "Top-up help",
 * "my topup still not arrived??" → "Top-up hasn't arrived". Rules for the words customers use most; anything else
 * falls back to their own words, tidied. Placeholder until the chatbot team's backend names chats (TO CONFIRM).
 */
const TOPICS: { re: RegExp; name: string; intents: [RegExp, string][] }[] = [
  { re: /\btop[\s-]?ups?\b|\bre?charge\b|\bdeposit|\badd (money|funds|balance)\b|\bfund(ing)?\b/, name: "Top-up", intents: [
    [/not (arrived|received|showing|show|in)|missing|still|haven'?t|hasn'?t|didn'?t|where/, "Top-up hasn't arrived"],
    [/how long|when|time|fast|wait/, "How long a top-up takes"],
    [/fee|cost|charge|%/, "Top-up fees"],
    [/how|method|ways?|paypal|payoneer|usdt|card|airwallex|pingpong/, "Ways to top up"],
  ] },
  { re: /\bblock|suspend|ban(ned)?\b|disabled|restrict|appeal/, name: "Blocked account", intents: [
    [/appeal|unblock|review|get (it )?back/, "Appealing a block"],
    [/why|reason/, "Why the account was blocked"],
  ] },
  { re: /\binvoice|receipt|bill(ing)?\b/, name: "Invoices", intents: [[/download|get|need|where|how/, "Getting an invoice"]] },
  { re: /\brefund|withdraw|money back|cash ?out/, name: "Refund request", intents: [] },
  { re: /\b(ad|ads)\b.*\b(reject|disapprov|declin|not approved)|reject(ed)? ad/, name: "Ad rejected", intents: [] },
  { re: /\bshare|add (a )?(member|user|people|team)|give access|bc|business center/, name: "Sharing an ad account", intents: [] },
  { re: /time ?zone/, name: "Ad account time zone", intents: [] },
  { re: /\b(open|create|new|get|apply for) (an? )?(ad )?account/, name: "Opening an ad account", intents: [] },
  { re: /\bpolicy|allowed|prohibited|banned products?|restricted products?/, name: "TikTok ad policy", intents: [] },
  { re: /\bprice|pricing|cost|how much/, name: "Pricing", intents: [] },
];
export function chatTitle(text: string): string {
  const q = text.toLowerCase().replace(/\s+/g, " ").trim();
  for (const t of TOPICS) {
    if (!t.re.test(q)) continue;
    for (const [re, title] of t.intents) if (re.test(q)) return title;
    return t.intents.length > 0 ? `${t.name} help` : t.name;
  }
  // Their own words, tidied: no greeting / "please", no trailing "?!", first letter capital.
  const tidy = text.replace(/\s+/g, " ").trim()
    .replace(/^(hi|hello|hey|dear [^,]*)[,!.\s]+/i, "").replace(/\b(please|pls|plz)\b[,\s]*/gi, "")
    .replace(/[?!.\s]+$/, "").replace(/\btop ?up\b/gi, "top-up");
  return titleFrom(tidy || text);
}

/** The customer's first message as a title: one line, first letter capital, at most 60 characters. */
export function titleFrom(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const one = flat.charAt(0).toUpperCase() + flat.slice(1);
  return one.length > 60 ? `${one.slice(0, 57).trimEnd()}…` : one;
}

/** "kelly@gmail.com" → "k•••@gmail.com" */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  return domain ? `${name.slice(0, 1)}•••@${domain}` : "•••";
}
