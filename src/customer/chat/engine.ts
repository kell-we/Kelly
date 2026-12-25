import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@shared/api";
import type { Customer, ID } from "@shared/types";
import {
  asksAppealStatus, aboutBlock, dayLong, decideBy, findAccountId, toAttachments, wantsAppeal,
  type AppealDraft, type AppealSendResult, type PickedFile, type SentAppeal,
} from "./appeal";
import { loadChats, maskEmail, storeChats, titleOf, type SavedChat } from "./history";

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
  | { kind: "msg"; from: From; text: string; articles?: ArticleRef[]; files?: string[]; failed?: () => void }
  | { kind: "event"; tone: "solved"; text: string }
  /** End-of-chat rating (D4 star tray). stars = null until picked; done = sent (or skipped the comment). */
  | { kind: "rating"; stars: RatingStars | null; comment: string | null; done: boolean }
  | { kind: "waiting"; email: string | null }
  /** The appeal form, open in the chat. */
  | { kind: "appealForm"; accountId: string }
  /** The appeal they sent. Its status shows in its card. */
  | { kind: "appeal"; appeal: SentAppeal };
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
  | "solved"
  | "appealOffer" // "Start appeal" / "Read how it works"
  | "appealForm" // the form is open; the message box hides
  | "appealSent" // in review; anything typed (or attached) goes to the team
  | "appealDecided"; // "Ask a question"

/** What other pages hand to the chat when they open it. */
export interface ChatStart {
  /** The customer's question, sent as the first message. */
  question?: string;
  /** Asked from a topic page. Kept as context only: the chat never names the service itself. */
  serviceName?: string;
  /** Article page "Still stuck?": the article they already read. */
  readArticleTitle?: string;
  /** "Appeal a block" on the block articles: opens the appeal form straight away. */
  appeal?: boolean;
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
  /** Chats with a team reply the customer hasn't seen yet, newest first. */
  unread: SavedChat[];
  /** Is the open chat on screen? A reply that arrives while it isn't counts as unread until it is. */
  setViewing: (v: boolean) => void;
  send: (text: string, files?: PickedFile[]) => SendResult;
  /** The open chat's appeal, for the date by the message box. */
  appeal: SentAppeal | null;
  /** What's typed in appeal forms, kept while the page is open. */
  appealDrafts: Map<string, AppealDraft>;
  startAppeal: () => void;
  cancelAppeal: (itemId: number) => void;
  sendAppeal: (itemId: number, draft: AppealDraft) => Promise<AppealSendResult>;
  askAboutAppeal: () => void;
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

/** DEMO only: nobody is on the admin side, so an appeal gets a decision after a few seconds, through the same admin
 *  function the team uses. A decision made in the admin view first wins. This sample account stays blocked. */
const DEMO_DECIDE_MS = 15000;
const DEMO_STAYS_BLOCKED = "AC-10835";

export function useChatEngine(): ChatEngine {
  const [items, setItems] = useState<Item[]>([]);
  const [step, setStep] = useState<Step>("ask");
  const [typing, setTyping] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedChat[]>(() => loadChats());

  /** The open chat got a team reply while it was off screen (scrolled away, other page, other tab). */
  const [missed, setMissed] = useState(false);
  const viewing = useRef(false);
  const setViewing = useCallback((v: boolean) => { viewing.current = v; if (v) setMissed(false); }, []);

  // Conversation facts that don't drive rendering. The customer (email) is kept for this visit only.
  const customer = useRef<Customer | null>(null);
  const conversationId = useRef<ID | null>(null);
  const chatIdRef = useRef<string | null>(null);
  const nextId = useRef(1);
  const timers = useRef<number[]>([]);
  /** Demo team replies keep going when the customer switches chat: they land in that chat as unread. */
  const teamTimers = useRef<number[]>([]);
  const appealDrafts = useRef(new Map<string, AppealDraft>());
  /** Where a cancelled appeal goes back to: the team if they already had this chat, otherwise free text. */
  const beforeAppeal = useRef<Step>("ask");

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
    // Title in proper terms (user, 2026-12-16): what they asked, rephrased (history.ts titleOf).
    const title = titleOf(items);
    if (!title) return;
    setHistory((list) => {
      // Time of the last message, not of opening it: reading an old chat doesn't make it the most recent one.
      const updatedAt = items[items.length - 1].at ?? Date.now();
      const saved: SavedChat = { id, title, updatedAt, items, step, conversationId: conversationId.current, unread: missed };
      const next = [saved, ...list.filter((c) => c.id !== id)].sort((a, b) => b.updatedAt - a.updatedAt);
      storeChats(next);
      return next;
    });
  }, [items, step, missed]);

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
  async function record(text: string, files: PickedFile[] = []) {
    if (!navigator.onLine) throw new Error("offline");
    if (!conversationId.current) {
      const c = await api.startConversation({ customer: customer.current ?? GUEST, productId: null, entry: "website", issueType: null, text });
      conversationId.current = c.id;
    } else {
      await api.sendCustomerMessage(conversationId.current, text, toAttachments(files));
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
        push({ kind: "msg", from: "bot", text: "Good question. Let me look into this for you, and I'll get back to you in this chat." });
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
    // The team is told straight away, not after the email question: the chat already says we're looking into it.
    if (conversationId.current) api.setSolvedByCustomer(conversationId.current, false).catch(() => {});
    const next = () => {
      if (customer.current) finishHandOff();
      else says(
        "If you'd like our reply by email too, type your email below. Or skip it: this chat is saved on this device, so you can come back here for the reply.",
        () => setStep("email"), 600,
      );
    };
    if (announce) says("No problem. Let me look into this for you. I'll reply in this chat.", next);
    else next();
  }

  function finishHandOff() {
    push({ kind: "waiting", email: customer.current ? maskEmail(customer.current.email) : null });
    setStep("handed");
    if (DEMO_TEAM_REPLY) demoTeamReply();
  }

  /** DEMO: the team replies in the same chat, in the same voice (no "a person joined"). If the customer has
   *  moved to another chat by then, the reply lands in this one's history, marked unread. */
  function demoTeamReply() {
    const id = chatIdRef.current;
    // Never asks for an account ID they've already given (Hung, 2026-12-24).
    // Decided when the reply lands, so an ID typed while waiting counts too.
    const reply = (list: Item[]) => knownAccountId(list)
      ? "Thanks for waiting. I've looked into this. Could you tell me when it started?"
      : "Thanks for waiting. I've looked into this. Could you tell me when it started, and send the ad account ID if it's about an account?";
    const here = () => chatIdRef.current === id;
    teamTimers.current.push(window.setTimeout(() => {
      if (here()) setTyping(true);
      teamTimers.current.push(window.setTimeout(() => {
        if (here()) {
          setTyping(false);
          const id = nextId.current++;
          setItems((list) => [...list, { kind: "msg", from: "team", text: reply(list), id, at: Date.now() }]);
          setStep("teamReplied");
          if (!viewing.current) setMissed(true);
          return;
        }
        setHistory((list) => {
          const next = list.map((c) => c.id !== id ? c : {
            ...c, step: "teamReplied" as Step, updatedAt: Date.now(), unread: true,
            items: [...c.items, { kind: "msg", from: "team", text: reply(c.items), id: Math.max(0, ...c.items.map((it) => it.id)) + 1, at: Date.now() } as Item],
          }).sort((a, b) => b.updatedAt - a.updatedAt);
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

  function send(raw: string, files: PickedFile[] = []): SendResult {
    const text = raw.trim();
    if (!text && files.length === 0) return "ok";
    if (step === "thinking" || step === "checking") return "busy";
    if (step === "email") {
      if (!EMAIL.test(text)) return "invalid-email";
      submitEmail(text);
      return "ok";
    }
    if (step === "appealSent" || step === "appealDecided") {
      const sent = () => record(text || "Files attached", files);
      push({ kind: "msg", from: "customer", text, ...(files.length > 0 ? { files: files.map((f) => f.file.name) } : {}) });
      sent().catch(() => markLastFailed(() => { sent().catch(() => {}); }));
      if (step === "appealDecided") says("Thanks. Let me look into it, and I'll reply in this chat.", () => setStep("handed"));
      return "ok";
    }
    const said = items.some((it) => it.kind === "msg" && it.from === "customer" && aboutBlock(it.text));
    const id = findAccountId(text);
    push({ kind: "msg", from: "customer", text });
    if (asksAppealStatus(text) && answerAppealStatus()) return "ok";
    if (step === "appealOffer" && id) { openAppealForm(id); return "ok"; }
    if (wantsAppeal(text) || (id && said && step !== "handed" && step !== "teamReplied")) { offerAppeal(); return "ok"; }
    if (step === "handed" || step === "teamReplied") {
      // The team has it: messages go to them, no automatic reply.
      record(text).catch(() => markLastFailed(() => record(text)));
      return "ok";
    }
    answer(text);
    return "ok";
  }

  function start({ question, readArticleTitle, appeal }: ChatStart) {
    if (appeal) {
      if (items.length > 0) newChat(); // an appeal gets its own chat, so its status is easy to find later
      push({ kind: "msg", from: "customer", text: "I want to appeal a block" });
      openAppealForm("");
      return;
    }
    const asks = question?.trim();
    if (readArticleTitle) {
      push({ kind: "msg", from: "customer", text: `I read “${readArticleTitle}”, but it didn't answer my question.` });
      if (!asks) { says("Thanks for letting us know. Tell us what's still not working and we'll help.", () => setStep("ask")); return; }
    }
    // Opened without a question (e.g. from a topic page): the chat just opens; it never names the service.
    if (asks) send(asks);
  }

  // ---------- Appeal ----------

  /** The latest account ID they typed in this chat, so it's never asked for twice. */
  function knownAccountId(list: Item[] = items): string | null {
    for (const it of [...list].reverse()) {
      const id = it.kind === "msg" && it.from === "customer" ? findAccountId(it.text) : null;
      if (id) return id;
    }
    return null;
  }

  /** "What's the status of my appeal?" Answers from the appeals sent on this device; false = none, answer as usual. */
  function answerAppealStatus(): boolean {
    for (const c of history) {
      const found = [...c.items].reverse().find((it) => it.kind === "appeal");
      if (found?.kind !== "appeal") continue;
      const a = found.appeal;
      const state = a.status === "unblocked" ? `Your account ${a.accountId} is unblocked.`
        : a.status === "kept_blocked" ? `Your appeal is decided: ${a.accountId} stays blocked.`
        : `Your appeal for ${a.accountId} is in review, with a decision by ${dayLong(decideBy(a.sentAt))}.`;
      const back = step;
      setStep("thinking");
      says(`${state} Open “${c.title}” in your chat history to see it.`, () => setStep(back === "answered" ? "ask" : back));
      return true;
    }
    return false;
  }

  function offerAppeal() {
    if (step !== "appealOffer") beforeAppeal.current = step === "handed" || step === "teamReplied" ? "handed" : "ask";
    teamTimers.current.forEach(clearTimeout); // DEMO: a scripted reply mustn't land in the middle of the form
    teamTimers.current = [];
    setStep("thinking");
    says("I can help you send an appeal. It takes a few minutes, and you can add screenshots or documents.", () => setStep("appealOffer"));
  }

  function openAppealForm(accountId: string) {
    push({ kind: "appealForm", accountId });
    setStep("appealForm");
  }

  const startAppeal = () => openAppealForm(knownAccountId() ?? "");

  function cancelAppeal(itemId: number) {
    setItems((list) => list.filter((it) => it.id !== itemId));
    appealDrafts.current.delete(`${chatIdRef.current}:${itemId}`);
    const back = beforeAppeal.current;
    beforeAppeal.current = "ask";
    setStep("thinking");
    says(back === "handed" ? "No problem. I'm still looking into your question." : "No problem. What else can we help with?", () => setStep(back), 400);
  }

  /** Changes a chat whether it's the open one or not. unread = something new for the customer to see. */
  function changeChat(id: string, next: Step | null, edit: (list: Item[]) => Item[], unread = false) {
    if (chatIdRef.current === id) {
      setItems(edit);
      if (next) setStep(next);
      if (unread && !viewing.current) setMissed(true);
      return;
    }
    setHistory((list) => {
      const out = list.map((c) => c.id !== id ? c : { ...c, title: titleOf(edit(c.items)) ?? c.title, items: edit(c.items), step: next ?? c.step, updatedAt: Date.now(), unread: unread || c.unread })
        .sort((a, b) => b.updatedAt - a.updatedAt);
      storeChats(out);
      return out;
    });
  }
  const make = (...add: NewItem[]) => add.map((it) => ({ ...it, id: nextId.current++, at: Date.now() }) as Item);

  async function sendAppeal(itemId: number, draft: AppealDraft): Promise<AppealSendResult> {
    const id = chatIdRef.current;
    if (!id) return "failed";
    const accountId = draft.accountId.trim().toUpperCase();
    const email = draft.email.trim();
    try {
      if (!navigator.onLine) throw new Error("offline");
      const block = await api.findBlockToAppeal(accountId);
      if (block.result !== "ok") return block.result;
      const ap = await api.submitAppeal({
        blockId: block.blockId, explanation: draft.reason.trim(), proof: toAttachments(draft.files),
        contactEmail: email || undefined, entry: "website",
      });
      const appeal: SentAppeal = {
        id: ap.id, accountId, explanation: ap.explanation, files: ap.proof.map((f) => f.fileName), email: email ? maskEmail(email) : null,
        sentAt: ap.sentAt, status: ap.status, decisionReason: null, decidedAt: null,
      };
      appealDrafts.current.delete(`${id}:${itemId}`);
      if (chatIdRef.current === id) conversationId.current = ap.conversationId;
      else setHistory((list) => list.map((c) => (c.id === id ? { ...c, conversationId: ap.conversationId } : c)));
      const reply = `Your appeal is sent. The team that placed the block will review it, and I'll reply in this chat${appeal.email ? ` and by email to ${appeal.email}` : ""}.`;
      const added = make({ kind: "appeal", appeal }, { kind: "msg", from: "bot", text: reply });
      changeChat(id, "appealSent", (list) => [...list.filter((it) => it.id !== itemId), ...added]);
      watchAppeal(id, ap.conversationId, ap.id, accountId);
      return "ok";
    } catch {
      return "failed";
    }
  }

  /** Shows what the team does with the appeal: their questions, then the decision. */
  function watchAppeal(id: string, conversation: ID, appealId: ID, accountId: string) {
    const seen = new Set<ID>();
    let decided = false;
    api.watchConversation(conversation, async (c) => {
      const fresh = c.messages.filter((m) => m.from === "team" && !seen.has(m.id));
      fresh.forEach((m) => seen.add(m.id));
      if (fresh.length === 0) return;
      const ap = await api.getAppeal(appealId).catch(() => null);
      if (ap && !decided && (ap.status === "unblocked" || ap.status === "kept_blocked")) {
        decided = true;
        const added = ap.status === "unblocked"
          // Solved, so it ends like any solved chat: the line, then the star rating (user, 2026-12-24).
          ? make(
            { kind: "msg", from: "team", text: "Your account is unblocked. You can run ads on it again." },
            { kind: "event", tone: "solved", text: "Chat solved" },
            { kind: "rating", stars: null, comment: null, done: false },
          )
          : make(
            { kind: "msg", from: "team", text: `Your account stays blocked. Reason: ${ap.decisionReason}` },
            { kind: "msg", from: "team", text: "This is our final decision on this block. You can still ask us about it here." },
          );
        changeChat(id, "appealDecided", (list) => [
          ...list.map((it) => it.kind === "appeal" && it.appeal.id === appealId
            ? { ...it, appeal: { ...it.appeal, status: ap.status, decisionReason: ap.decisionReason, decidedAt: ap.decidedAt } } : it),
          ...added,
        ], true);
        return;
      }
      const added = make(...fresh.map((m) => ({ kind: "msg" as const, from: "team" as const, text: m.text })));
      changeChat(id, decided ? "teamReplied" : null, (list) => [...list, ...added], true);
    });
    if (DEMO_TEAM_REPLY) window.setTimeout(async () => {
      const ap = await api.getAppeal(appealId).catch(() => null);
      if (!ap || ap.decidedAt) return;
      api.decideAppeal({ side: "ecomdy", agentId: "a-minh" }, appealId, accountId === DEMO_STAYS_BLOCKED
        ? { unblock: false, reason: "The ads still show a product that isn't allowed." } : { unblock: true }).catch(() => {});
    }, DEMO_DECIDE_MS);
  }

  const askAboutAppeal = () => says("Sure. What would you like to ask?", undefined, 400);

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
    setMissed(false);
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
    setMissed(false);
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

  const last = [...items].reverse().find((it) => it.kind === "appeal");
  const appeal = last?.kind === "appeal" ? last.appeal : null;

  return {
    items, step, typing, online, suggestions, chatId, history, unread: history.filter((c) => c.unread), setViewing,
    send, start, skipEmail, solved, stillNeedHelp, askSomethingElse, newChat, openChat, deleteChat, clearHistory,
    rate, teamSolved,
    appeal, appealDrafts: appealDrafts.current, startAppeal, cancelAppeal, sendAppeal, askAboutAppeal,
  };
}
