import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@shared/api";
import type { Customer, ID } from "@shared/types";
import { chatTitle, loadChats, maskEmail, storeChats, type SavedChat } from "./history";

/*
 * The conversation itself, shared by the big chat on Help home (HeroChat) and the floating chat window on the
 * other pages (ChatPanel): both show the same chat.
 *
 * Supervisor feedback, 2026-12-11:
 *  - Never say "assistant" or "AI", and never "I'll pass you to another person". When it can't answer it says
 *    it will check with the internal team, who then reply in the same chat, in the same voice.
 *  - Email is optional and only asked for when the team needs to follow up (it's sensitive). Skipping is fine:
 *    the chat is saved on this device, so the customer can come back for the reply.
 *  - Never name a service in the chat's own words.
 *  - History is saved on the device (see history.ts), no sign-in.
 *
 * The real chatbot is built by another team. Until then the "answer" is the best-matching help article from
 * the fake API, and a DEMO team reply arrives a few seconds after a hand-off (DEMO_TEAM_REPLY).
 */

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** DEMO only: shows what a team reply looks like. Remove when the real backend is in. */
const DEMO_TEAM_REPLY = true;
/** Shown while the team has it. TO CONFIRM: reply-time target (proposed: Payment 4 business hours, others 1 day). */
export const REPLY_TIME = "about 4 hours";

/** "bot" = automatic reply; "team" = a reply typed by the support team (shown the same way to the customer). */
export type From = "bot" | "customer" | "team";
export interface ArticleRef { id: ID; slug: string; title: string }
export type NewItem =
  | { kind: "msg"; from: From; text: string; articles?: ArticleRef[]; failed?: () => void }
  | { kind: "event"; tone: "solved"; text: string }
  /** End-of-chat rating (D4 star tray). stars = null until picked; done = sent (or skipped the comment). */
  | { kind: "rating"; stars: RatingStars | null; comment: string | null; done: boolean }
  | { kind: "waiting"; email: string | null };
export type Item = NewItem & { id: number; at: number };
export type RatingStars = 1 | 2 | 3 | 4 | 5;

/** Which quick replies show under the last message. */
export type Step =
  | "ask" // free text
  | "thinking" // a reply is on its way
  | "answered" // "That fixed it" / "I still need help"
  | "email" // optional email before the team follows up ("Skip" shown)
  | "checking" // email being checked
  | "handed" // the team has it; anything typed goes to them
  | "teamReplied"
  | "solved";

/** What other pages hand to the chat when they open it. */
export interface ChatStart {
  /** The customer's question, sent as the first message. */
  question?: string;
  /** Asked from a topic page. Kept as context only: the chat never names the service itself. */
  serviceName?: string;
  /** Article page "Still stuck?": the article they already read. */
  readArticleTitle?: string;
}

export type SendResult = "ok" | "invalid-email" | "busy";

export interface ChatEngine {
  items: Item[];
  step: Step;
  typing: boolean;
  online: boolean;
  /** Popular questions, offered before the first message. */
  suggestions: string[];
  chatId: string | null;
  history: SavedChat[];
  /** Chats with a team reply the customer hasn't opened yet, newest first. */
  unread: SavedChat[];
  send: (text: string) => SendResult;
  start: (st: ChatStart) => void;
  skipEmail: () => void;
  solved: () => void;
  stillNeedHelp: () => void;
  askSomethingElse: () => void;
  newChat: () => void;
  /** Save the end-of-chat rating. done = false keeps the card open (1–3 stars: the comment box shows). */
  rate: (itemId: number, stars: RatingStars, comment: string | null, done: boolean) => void;
  /** The team marked the chat solved (admin view, "Reply & solve"): end it with the rating. Wired to the backend
   *  later; nothing calls it in the demo yet. */
  teamSolved: () => void;
  openChat: (id: string) => void;
  deleteChat: (id: string) => void;
  clearHistory: () => void;
}

const GUEST: Customer = { email: "", knownAccount: false, productIds: [] }; // TO CONFIRM: chats without an email

export function useChatEngine(): ChatEngine {
  const [items, setItems] = useState<Item[]>([]);
  const [step, setStep] = useState<Step>("ask");
  const [typing, setTyping] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedChat[]>(() => loadChats());

  // Conversation facts that don't drive rendering. The customer (email) is kept for this visit only.
  const customer = useRef<Customer | null>(null);
  const conversationId = useRef<ID | null>(null);
  const chatIdRef = useRef<string | null>(null);
  const nextId = useRef(1);
  const timers = useRef<number[]>([]);
  /** Demo team replies keep going when the customer switches chat: they land in that chat as unread. */
  const teamTimers = useRef<number[]>([]);

  useEffect(() => {
    api.listPopularSearches().then((q) => setSuggestions(q.slice(0, 4))).catch(() => setSuggestions([]));
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  // Save the chat on this device whenever it changes (once the customer has said something).
  useEffect(() => {
    const id = chatIdRef.current;
    if (!id) return;
    const first = items.find((it) => it.kind === "msg" && it.from === "customer");
    if (!first || first.kind !== "msg") return;
    // Title in proper terms (user, 2026-12-16): what they asked, rephrased (history.ts chatTitle).
    const title = chatTitle(first.text);
    setHistory((list) => {
      const saved: SavedChat = { id, title, updatedAt: Date.now(), items, step, conversationId: conversationId.current, unread: false };
      const next = [saved, ...list.filter((c) => c.id !== id)];
      storeChats(next);
      return next;
    });
  }, [items, step]);

  const push = (...add: NewItem[]) => {
    if (!chatIdRef.current && add.some((it) => it.kind === "msg" && it.from === "customer")) {
      chatIdRef.current = `chat-${Date.now().toString(36)}`;
      setChatId(chatIdRef.current);
    }
    setItems((list) => [...list, ...add.map((it) => ({ ...it, id: nextId.current++, at: Date.now() }) as Item)]);
  };
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const stopTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; setTyping(false); };

  /** A reply "types" for a moment, then appears. */
  function says(text: string, then?: () => void, ms = 700, from: From = "bot") {
    setTyping(true);
    later(() => { setTyping(false); push({ kind: "msg", from, text }); then?.(); }, ms);
  }

  /** Sends the customer's message to the conversation (creating it the first time). Throws if it fails. */
  async function record(text: string) {
    if (!navigator.onLine) throw new Error("offline");
    if (!conversationId.current) {
      const c = await api.startConversation({ customer: customer.current ?? GUEST, productId: null, entry: "website", issueType: null, text });
      conversationId.current = c.id;
    } else {
      await api.sendCustomerMessage(conversationId.current, text);
    }
  }

  /** The customer's last message didn't go through: shows "Not sent · Try again" under it. */
  function markLastFailed(retry: () => void) {
    setItems((list) => {
      const i = list.map((it) => it.kind === "msg" && it.from === "customer").lastIndexOf(true);
      if (i < 0) return list;
      const copy = [...list];
      const it = copy[i] as Extract<Item, { kind: "msg" }>;
      copy[i] = {
        ...it,
        failed: () => {
          setItems((l) => l.map((x) => (x.id === it.id ? { ...x, failed: undefined } : x)));
          retry();
        },
      };
      return copy;
    });
  }

  /** Best-matching article as the answer, or straight to the team when nothing matches. */
  async function answer(q: string) {
    setStep("thinking");
    setTyping(true);
    try {
      await record(q);
      const found = await api.searchArticles(q);
      setTyping(false);
      if (found.length > 0) {
        push({
          kind: "msg", from: "bot", text: found[0].summary,
          articles: found.slice(0, 3).map((a) => ({ id: a.id, slug: a.slug, title: a.title })),
        });
        setStep("answered");
      } else {
        push({ kind: "msg", from: "bot", text: "Good question. Let me look into this for you, and I'll get back to you right here." });
        handOff(false);
      }
    } catch {
      setTyping(false);
      markLastFailed(() => answer(q));
      setStep("ask");
    }
  }

  /** The team takes over. Asks for an (optional) email first if we don't have one. */
  function handOff(announce = true) {
    const next = () => {
      if (customer.current) finishHandOff();
      else says(
        "If you'd like our reply by email too, type your email below. Or skip it: this chat is saved on this device, so you can come back here for the reply.",
        () => setStep("email"), 600,
      );
    };
    if (announce) says("No problem. Let me look into this for you. I'll reply right here.", next);
    else next();
  }

  function finishHandOff() {
    push({ kind: "waiting", email: customer.current ? maskEmail(customer.current.email) : null });
    setStep("handed");
    if (conversationId.current) api.setSolvedByCustomer(conversationId.current, false).catch(() => {});
    if (DEMO_TEAM_REPLY) demoTeamReply();
  }

  /** DEMO: the team replies in the same chat, in the same voice (no "a person joined"). If the customer has
   *  moved to another chat by then, the reply lands in this one's history, marked unread. */
  function demoTeamReply() {
    const id = chatIdRef.current;
    const text = "Thanks for waiting. I've looked into this. Could you tell me when it started, and send the ad account ID if it's about an account?";
    const here = () => chatIdRef.current === id;
    teamTimers.current.push(window.setTimeout(() => {
      if (here()) setTyping(true);
      teamTimers.current.push(window.setTimeout(() => {
        if (here()) {
          setTyping(false);
          push({ kind: "msg", from: "team", text });
          setStep("teamReplied");
          return;
        }
        setHistory((list) => {
          const next = list.map((c) => c.id !== id ? c : {
            ...c, step: "teamReplied" as Step, updatedAt: Date.now(), unread: true,
            items: [...c.items, { kind: "msg", from: "team", text, id: Math.max(0, ...c.items.map((it) => it.id)) + 1, at: Date.now() } as Item],
          });
          storeChats(next);
          return next;
        });
      }, 2200));
    }, 6000));
  }

  async function submitEmail(email: string) {
    const masked = maskEmail(email.trim());
    push({ kind: "msg", from: "customer", text: masked });
    setStep("checking");
    setTyping(true);
    try {
      if (!navigator.onLine) throw new Error("offline");
      customer.current = await api.checkEmail(email);
      setTyping(false);
      says(`Thanks. We'll also email ${masked} when we reply.`, finishHandOff, 500);
    } catch {
      setTyping(false);
      setStep("email");
      markLastFailed(() => { setItems((l) => l.slice(0, -1)); submitEmail(email); });
    }
  }

  // ---------- Actions ----------

  function send(raw: string): SendResult {
    const text = raw.trim();
    if (!text) return "ok";
    if (step === "thinking" || step === "checking") return "busy";
    if (step === "email") {
      if (!EMAIL.test(text)) return "invalid-email";
      submitEmail(text);
      return "ok";
    }
    push({ kind: "msg", from: "customer", text });
    if (step === "handed" || step === "teamReplied") {
      // The team has it: messages go to them, no automatic reply.
      record(text).catch(() => markLastFailed(() => record(text)));
      return "ok";
    }
    answer(text);
    return "ok";
  }

  function start({ question, readArticleTitle }: ChatStart) {
    const asks = question?.trim();
    if (readArticleTitle) {
      push({ kind: "msg", from: "customer", text: `I read “${readArticleTitle}”, but it didn't answer my question.` });
      if (!asks) { says("Thanks for letting us know. Tell us what's still not working and we'll help.", () => setStep("ask")); return; }
    }
    // Opened without a question (e.g. from a topic page): the chat just opens; it never names the service.
    if (asks) send(asks);
  }

  function skipEmail() {
    push({ kind: "msg", from: "customer", text: "Skip email" });
    finishHandOff();
  }

  function solved() {
    push({ kind: "msg", from: "customer", text: "That fixed it" });
    if (conversationId.current) api.setSolvedByCustomer(conversationId.current, true).catch(() => {});
    says("Great, glad that's sorted.", endWithRating);
  }

  /** Every finished chat ends the same way: the "Chat solved" line, then "How helpful was this chat?". */
  function endWithRating() {
    push({ kind: "event", tone: "solved", text: "Chat solved" }, { kind: "rating", stars: null, comment: null, done: false });
    setStep("solved");
  }

  function teamSolved() {
    stopTimers();
    setTyping(false);
    endWithRating();
  }

  function rate(itemId: number, stars: RatingStars, comment: string | null, done: boolean) {
    setItems((list) => list.map((it) => (it.id === itemId && it.kind === "rating" ? { ...it, stars, comment, done } : it)));
    if (done && conversationId.current) api.rateConversation(conversationId.current, stars, comment).catch(() => {});
  }

  function stillNeedHelp() {
    push({ kind: "msg", from: "customer", text: "I still need help" });
    if (step === "teamReplied") {
      if (conversationId.current) api.setSolvedByCustomer(conversationId.current, false).catch(() => {});
      says("Tell us what's still not working and we'll pick it up here.", () => setStep("handed"));
    } else handOff();
  }

  function askSomethingElse() {
    conversationId.current = null; // a new question = a new request for the team
    says("Sure. What else can we help with?", () => setStep("ask"), 400);
  }

  const newChat = useCallback(() => {
    stopTimers();
    setItems([]);
    setStep("ask");
    chatIdRef.current = null;
    setChatId(null);
    conversationId.current = null;
  }, []);

  function openChat(id: string) {
    const saved = history.find((c) => c.id === id);
    if (!saved) return;
    stopTimers();
    chatIdRef.current = saved.id;
    setChatId(saved.id);
    conversationId.current = saved.conversationId;
    nextId.current = Math.max(nextId.current, ...saved.items.map((it) => it.id + 1));
    setItems(saved.items);
    if (saved.unread) {
      setHistory((list) => { const next = list.map((c) => (c.id === id ? { ...c, unread: false } : c)); storeChats(next); return next; });
    }
    // A reply that was on its way when the page closed can't resume: let them type again.
    setStep(saved.step === "thinking" || saved.step === "checking" ? "ask" : saved.step);
  }

  function deleteChat(id: string) {
    setHistory((list) => { const next = list.filter((c) => c.id !== id); storeChats(next); return next; });
    if (id === chatIdRef.current) newChat();
  }

  function clearHistory() {
    storeChats([]);
    setHistory([]);
    newChat();
  }

  return {
    items, step, typing, online, suggestions, chatId, history, unread: history.filter((c) => c.unread),
    send, start, skipEmail, solved, stillNeedHelp, askSomethingElse, newChat, openChat, deleteChat, clearHistory,
    rate, teamSolved,
  };
}
