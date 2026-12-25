import { useCallback, useEffect, useRef, useState } from "react";
import { api, NotFoundError } from "@shared/api";
import type { Conversation, Customer, ID, Message } from "@shared/types";
import {
  asksAppealStatus, asksWhen, aboutBlock, dayLong, decideBy, findAccountId, isDecided, smallTalk, toAccountId, toAttachments, wantsAppeal,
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
  | { kind: "msg"; from: From; text: string; articles?: ArticleRef[]; files?: string[]; failed?: boolean; /** The team message this shows, so it never shows twice (two tabs). */ ref?: string }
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
  /** "Try again" under a message that wasn't sent. */
  retry: (itemId: number) => void;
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

/** The team has the chat: anything typed goes to them. */
const TEAM_STEPS = new Set<Step>(["handed", "teamReplied", "appealSent", "appealDecided"]);

type Followed = Pick<SentAppeal, "id" | "accountId" | "sentAt">;
/** The sample data reuses appeal ids after a refresh, so the time it was sent is part of the key. */
const followKey = (a: Followed) => `${a.id} ${a.sentAt}`;

const STILL_NEED_HELP = "I still need help";
const SORTED = "Great, glad that's sorted.";
type Msg = Extract<Item, { kind: "msg" }>;
const isCustomer = (it: Item): it is Msg => it.kind === "msg" && it.from === "customer";
const lastWhere = (list: Item[], test: (it: Item) => boolean) => list.map(test).lastIndexOf(true);
const lastCard = (list: Item[]): SentAppeal | null => {
  const it = list[lastWhere(list, (x) => x.kind === "appeal")];
  return it?.kind === "appeal" ? it.appeal : null;
};
/** The team has this chat and hasn't replied since. */
const waitsForTeam = (list: Item[]) => lastWhere(list, (it) => it.kind === "waiting") > lastWhere(list, (it) => it.kind === "event" || (it.kind === "msg" && it.from === "team"));

/** What changes in a chat. */
interface Change {
  add?: NewItem[];
  edit?: (list: Item[]) => Item[];
  step?: Step;
  /** From the team: counts as unread when the customer isn't looking. */
  team?: boolean;
  /** Never counts as unread (e.g. the thank-you after "That fixed it"). */
  quiet?: boolean;
}

/*
 * Every chat is saved on the device as it changes, and the open chat is a view of one of them. Replies always carry the id
 * of the chat they belong to, so closing, switching or refreshing never loses a reply or puts it in another chat.
 */
export function useChatEngine(): ChatEngine {
  const [items, setItems] = useState<Item[]>([]);
  const [step, setStep] = useState<Step>("ask");
  const [typingIn, setTypingIn] = useState<string[]>([]);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedChat[]>(() => loadChats());

  /** The open chat, always up to date (state only updates at the next render). null = none yet. */
  const current = useRef<SavedChat | null>(null);
  const viewing = useRef(false);
  /** The customer (email), kept for this visit only. */
  const customer = useRef<Customer | null>(null);
  const timers = useRef(new Set<number>());
  /** DEMO: the scripted team reply on its way, per chat. */
  const demoReplies = useRef(new Map<string, number>());
  /** Goes up when the chat leaves the page: answers still being fetched then stop, and are asked again on return. */
  const visit = useRef(0);
  const appealDrafts = useRef(new Map<string, AppealDraft>());
  /** Appeals we follow (followKey) → how to stop. */
  const appealWatches = useRef(new Map<string, () => void>());
  /** What a failed message needs to be sent again. Never saved: files can't be, and an email mustn't be. */
  const unsent = useRef(new Map<string, { files?: PickedFile[]; email?: string }>());

  // ---------- Chats ----------

  function show(c: SavedChat | null) {
    current.current = c;
    setChatId(c?.id ?? null);
    setItems(c?.items ?? []);
    setStep(c?.step ?? "ask");
  }

  /** Changes the saved list. Always starts from what's saved now, so two open tabs don't undo each other. */
  const saveList = (edit: (list: SavedChat[]) => SavedChat[]) => {
    const next = edit(loadChats()).sort((a, b) => b.updatedAt - a.updatedAt);
    storeChats(next);
    setHistory(next);
  };
  const save = (c: SavedChat) => saveList((list) => [c, ...list.filter((x) => x.id !== c.id)]);

  /** A chat as it is now. undefined = deleted. */
  const read = (id: string): SavedChat | undefined => (current.current?.id === id ? current.current : loadChats().find((c) => c.id === id));

  function update(id: string, { add = [], edit, step: next, team, quiet }: Change) {
    const c = read(id);
    if (!c) return;
    const open = current.current?.id === id;
    const kept = edit ? edit(c.items) : c.items;
    let nextId = Math.max(0, ...c.items.map((it) => it.id));
    const list = [...kept, ...add.map((it) => ({ ...it, id: ++nextId, at: Date.now() }) as Item)];
    const saved: SavedChat = {
      ...c, items: list, step: next ?? c.step, title: titleOf(list) ?? c.title,
      // Time of the last message, not of opening it: reading an old chat doesn't make it the most recent one.
      updatedAt: list[list.length - 1]?.at ?? c.updatedAt,
      unread: c.unread || (add.length > 0 && !quiet && (open ? !!team && !viewing.current : true)),
    };
    save(saved);
    if (open) show(saved);
  }

  /** Something the customer does in the open chat (starting one if there's none). Returns the chat's id. */
  function push(add: NewItem, next?: Step): string {
    if (!current.current) {
      current.current = { id: `chat-${Date.now().toString(36)}`, title: "New chat", updatedAt: Date.now(), items: [], step: "ask", conversationId: null, unread: false };
    }
    const { id } = current.current;
    update(id, { add: [add], step: next, quiet: true });
    return id;
  }

  const setConversation = (id: string, conversation: ID | null) => {
    const c = read(id);
    if (!c) return;
    const saved = { ...c, conversationId: conversation };
    save(saved);
    if (current.current?.id === id) current.current = saved;
  };

  const setViewing = useCallback((v: boolean) => {
    viewing.current = v;
    const c = current.current;
    if (v && c?.unread) { current.current = { ...c, unread: false }; save(current.current); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- only uses refs

  function later(fn: () => void, ms: number) {
    const t = window.setTimeout(() => { timers.current.delete(t); fn(); }, ms);
    timers.current.add(t);
    return t;
  }
  const setTyping = (id: string, on: boolean) => setTypingIn((l) => (on ? [...l.filter((x) => x !== id), id] : l.filter((x) => x !== id)));

  /** A reply "types" for a moment, then appears in its chat. */
  function says(id: string, text: string, { ms = 700, then, add = [], ...change }: Change & { ms?: number; then?: () => void } = {}) {
    setTyping(id, true);
    later(() => {
      setTyping(id, false);
      update(id, { ...change, add: [{ kind: "msg", from: "bot", text }, ...add] });
      then?.();
    }, ms);
  }

  // ---------- Sending ----------

  /** Sends the customer's message to the conversation (creating it the first time). Throws if it fails. */
  async function record(id: string, text: string, files: PickedFile[] = []) {
    if (!navigator.onLine) throw new Error("offline");
    const c = read(id);
    if (!c) return;
    if (c.conversationId) {
      try {
        await api.sendCustomerMessage(c.conversationId, text, toAttachments(files));
        return;
      } catch (e) {
        if (!(e instanceof NotFoundError)) throw e; // the sample data starts over on refresh: start it again below
      }
    }
    const started = await api.startConversation({ customer: customer.current ?? GUEST, productId: null, entry: "website", issueType: null, text });
    if (files.length > 0) await api.sendCustomerMessage(started.id, "Files attached", toAttachments(files));
    setConversation(id, started.id);
    if (TEAM_STEPS.has(c.step)) await api.setSolvedByCustomer(started.id, false);
  }

  const markFailed = (id: string, itemId: number, failed: boolean, next?: Step) =>
    update(id, { step: next, edit: (list) => list.map((it) => (it.id === itemId && it.kind === "msg" ? { ...it, failed: failed || undefined } : it)) });

  /** To the team: no automatic reply. */
  function toTeam(id: string, itemId: number, text: string, files: PickedFile[] = []) {
    return record(id, text || "Files attached", files).then(() => { unsent.current.delete(`${id}:${itemId}`); }).catch(() => {
      if (files.length > 0) unsent.current.set(`${id}:${itemId}`, { files });
      markFailed(id, itemId, true);
    });
  }

  /** Sends a failed message again: "Try again", or by itself once the connection is back. */
  async function sendAgain(id: string, itemId: number) {
    const c = read(id);
    const it = c?.items.find((x) => x.id === itemId);
    if (!c || !it || it.kind !== "msg" || !it.failed || !navigator.onLine) return;
    const kept = unsent.current.get(`${id}:${itemId}`);
    const remove = (list: Item[]) => list.filter((x) => x.id !== itemId);
    if (c.step === "email") {
      update(id, { edit: remove }); // still asking for it: after a refresh they type it again
      if (kept?.email) await submitEmail(id, kept.email);
      return;
    }
    if (it.files?.length && !kept?.files) {
      update(id, { edit: remove, add: [{ kind: "msg", from: "bot", text: "Your files weren't sent. Please attach them again." }], quiet: true });
      return;
    }
    markFailed(id, itemId, false);
    if (TEAM_STEPS.has(c.step)) await toTeam(id, itemId, it.text, kept?.files);
    else await respond(id, it);
  }
  const retry = (itemId: number) => { if (current.current) sendAgain(current.current.id, itemId); };

  async function sendUnsent() {
    for (const c of loadChats()) for (const it of c.items) if (it.kind === "msg" && it.failed) await sendAgain(c.id, it.id);
  }

  // ---------- Answers ----------

  /** The automatic reply to something they typed, while the team doesn't have the chat. */
  function respond(id: string, message: Msg): Promise<void> | void {
    const c = read(id);
    if (!c) return;
    const { text } = message;
    const back: Step = c.step === "thinking" || c.step === "answered" ? "ask" : c.step;
    const talk = c.step === "handed" || c.step === "teamReplied" ? null : smallTalk(text);
    if (talk) { update(id, { step: "thinking" }); says(id, talk, { step: back, ms: 500 }); return; }
    const status = asksAppealStatus(text) ? appealStatus(findAccountId(text)) : null;
    if (status) { update(id, { step: "thinking" }); says(id, status, { step: back }); return; }
    const account = findAccountId(text);
    if (c.step === "appealOffer" && toAccountId(text)) { openAppealForm(id, toAccountId(text)!); return; }
    const said = c.items.some((it) => it.id !== message.id && isCustomer(it) && aboutBlock(it.text));
    if (wantsAppeal(text) || (account && said && c.step !== "handed" && c.step !== "teamReplied")) { offerAppeal(id); return; }
    if (c.step === "handed" || c.step === "teamReplied") return toTeam(id, message.id, text);
    return answer(id, message);
  }

  /** Best-matching article as the answer, or straight to the team when nothing matches. */
  async function answer(id: string, message: Msg) {
    const now = visit.current;
    update(id, { step: "thinking" });
    setTyping(id, true);
    try {
      await record(id, message.text);
      const found = await api.searchArticles(message.text);
      if (visit.current !== now) return;
      setTyping(id, false);
      if (read(id)?.step !== "thinking") return; // answered in another tab, or deleted
      if (found.length > 0) {
        update(id, { step: "answered", add: [{
          kind: "msg", from: "bot", text: found[0].summary,
          articles: found.slice(0, 3).map((a) => ({ id: a.id, slug: a.slug, title: a.title })),
        }] });
      } else {
        update(id, { add: [{ kind: "msg", from: "bot", text: "Good question. Let me look into this for you, and I'll get back to you in this chat." }] });
        handOff(id, false);
      }
    } catch {
      if (visit.current !== now) return;
      setTyping(id, false);
      markFailed(id, message.id, true, "ask");
    }
  }

  /** The team takes over. Asks for an (optional) email first if we don't have one. */
  function handOff(id: string, announce = true) {
    // The team is told straight away, not after the email question: the chat already says we're looking into it.
    const conversation = read(id)?.conversationId;
    if (conversation) api.setSolvedByCustomer(conversation, false).catch(() => {});
    update(id, { step: "thinking" });
    const next = () => {
      if (customer.current) finishHandOff(id);
      else says(id, "If you'd like our reply by email too, type your email below. Or skip it: this chat is saved on this device, so you can come back here for the reply.", { step: "email", ms: 600 });
    };
    if (announce) says(id, "No problem. Let me look into this for you. I'll reply in this chat.", { then: next });
    else next();
  }

  function finishHandOff(id: string) {
    const conversation = read(id)?.conversationId;
    // The team needs the email too, or they can't write to it.
    if (customer.current && conversation) api.setConversationCustomer(conversation, customer.current).catch(() => {});
    update(id, { step: "handed", quiet: true, add: [{ kind: "waiting", email: customer.current ? maskEmail(customer.current.email) : null }] });
    demoTeamReply(id);
  }

  /** DEMO: the team replies in the same chat, in the same voice (no "a person joined"). */
  function demoTeamReply(id: string) {
    if (!DEMO_TEAM_REPLY || demoReplies.current.has(id)) return;
    demoReplies.current.set(id, later(() => {
      setTyping(id, true);
      demoReplies.current.set(id, later(() => {
        demoReplies.current.delete(id);
        setTyping(id, false);
        const c = read(id);
        if (c?.step !== "handed" || !waitsForTeam(c.items)) return;
        // Never asks for an account ID they've already given (Hung, 2026-12-24), also while waiting.
        const text = knownAccountId(c.items)
          ? "Thanks for waiting. I've looked into this. Could you tell me when it started?"
          : "Thanks for waiting. I've looked into this. Could you tell me when it started, and send the ad account ID if it's about an account?";
        update(id, { step: "teamReplied", team: true, add: [{ kind: "msg", from: "team", text }] });
      }, 2200));
    }, 6000));
  }
  function stopDemoReply(id: string) {
    const t = demoReplies.current.get(id);
    if (t === undefined) return;
    clearTimeout(t);
    timers.current.delete(t);
    demoReplies.current.delete(id);
    setTyping(id, false);
  }

  async function submitEmail(id: string, typed: string) {
    const email = typed.trim();
    const masked = maskEmail(email);
    update(id, { step: "checking", quiet: true, add: [{ kind: "msg", from: "customer", text: masked }] });
    const itemId = read(id)?.items.at(-1)?.id ?? 0;
    const now = visit.current;
    setTyping(id, true);
    try {
      if (!navigator.onLine) throw new Error("offline");
      customer.current = await api.checkEmail(email);
      if (visit.current !== now) return;
      says(id, `Thanks. We'll also email ${masked} when we reply.`, { ms: 500, quiet: true, then: () => finishHandOff(id) });
    } catch {
      setTyping(id, false);
      unsent.current.set(`${id}:${itemId}`, { email });
      markFailed(id, itemId, true, "email");
    }
  }

  // ---------- Actions ----------

  function send(raw: string, files: PickedFile[] = []): SendResult {
    const text = raw.trim();
    const at = current.current?.step ?? "ask";
    if (!text && files.length === 0) return "ok";
    if (at === "thinking" || at === "checking") return "busy";
    if (at === "email" && current.current) {
      if (!EMAIL.test(text)) return "invalid-email";
      submitEmail(current.current.id, text);
      return "ok";
    }
    const id = push({ kind: "msg", from: "customer", text, ...(files.length > 0 ? { files: files.map((f) => f.file.name) } : {}) });
    const message = current.current!.items.at(-1) as Msg;
    if (at === "appealSent" || at === "appealDecided") {
      toTeam(id, message.id, text, files);
      if (at === "appealDecided") { update(id, { step: "handed" }); says(id, "Thanks. Let me look into it, and I'll reply in this chat."); }
      else if (asksWhen(text)) {
        const status = appealStatus(findAccountId(text) ?? lastCard(current.current!.items)?.accountId ?? null);
        if (status) says(id, status);
      }
      return "ok";
    }
    respond(id, message);
    return "ok";
  }

  function start({ question, readArticleTitle, appeal }: ChatStart) {
    const asks = question?.trim();
    if (!asks && !readArticleTitle && !appeal) return; // just opens the chat
    // A new question only continues the open chat while that's still a plain question. An appeal, a chat the team has or a
    // finished one stays as it is, so its status keeps meaning one thing (Hung, 2026-12-25).
    const c = current.current;
    if (c && (appeal || lastCard(c.items) || (c.step !== "ask" && c.step !== "answered"))) newChat();
    if (appeal) {
      openAppealForm(push({ kind: "msg", from: "customer", text: "I want to appeal a block" }), "");
      return;
    }
    if (readArticleTitle) {
      const id = push({ kind: "msg", from: "customer", text: `I read “${readArticleTitle}”, but it didn't answer my question.` }, "ask");
      if (!asks) { says(id, "Thanks for letting us know. Tell us what's still not working and we'll help."); return; }
    }
    // Opened without a question (e.g. from a topic page): the chat just opens; it never names the service.
    if (asks) send(asks);
  }

  // ---------- Appeal ----------

  /** The latest account ID they typed in this chat, so it's never asked for twice. */
  function knownAccountId(list: Item[]): string | null {
    for (const it of [...list].reverse()) {
      const id = isCustomer(it) ? findAccountId(it.text) : null;
      if (id) return id;
    }
    return null;
  }

  /** "What's the status of my appeal?" From the appeals sent on this device: the account they named, or all of them.
   *  null = none here, answer as usual. */
  function appealStatus(accountId: string | null): string | null {
    const found = new Map<string, SentAppeal>();
    for (const c of loadChats()) for (const it of [...c.items].reverse()) {
      if (it.kind === "appeal" && !found.has(it.appeal.accountId)) found.set(it.appeal.accountId, it.appeal);
    }
    if (found.size === 0) return null;
    if (accountId && !found.has(accountId)) return `I can't find an appeal for ${accountId} on this device. Check the ID, or look in the browser you sent it from.`;
    const list = accountId ? [found.get(accountId)!] : [...found.values()];
    const lines = list.map((a) => {
      if (a.status === "unblocked") return `${a.accountId} is unblocked.`;
      if (a.status === "kept_blocked") return `${a.accountId} stays blocked.${a.decisionReason ? ` Reason: ${a.decisionReason}` : ""}`;
      const due = decideBy(a.sentAt);
      return due.getTime() < Date.now() ? `Your appeal for ${a.accountId} is taking longer than planned. We're still reviewing it.`
        : `Your appeal for ${a.accountId} is in review. You'll get a decision by ${dayLong(due)}.`;
    });
    return lines.join(" ");
  }

  function offerAppeal(id: string) {
    stopDemoReply(id); // DEMO: a scripted reply mustn't land in the middle of the form
    update(id, { step: "thinking" });
    says(id, "I can help you send an appeal. It takes a few minutes, and you can add screenshots or documents.", { step: "appealOffer" });
  }

  const openAppealForm = (id: string, accountId: string) => update(id, { step: "appealForm", quiet: true, add: [{ kind: "appealForm", accountId }] });

  const startAppeal = () => { const c = current.current; if (c) openAppealForm(c.id, knownAccountId(c.items) ?? ""); };

  function cancelAppeal(itemId: number) {
    const c = current.current;
    if (!c) return;
    appealDrafts.current.delete(`${c.id}:${itemId}`);
    // Back to the team if they already had this chat, otherwise free text.
    const team = lastWhere(c.items, (it) => it.kind === "waiting") > lastWhere(c.items, (it) => it.kind === "event");
    update(c.id, { step: team ? "handed" : "ask", edit: (list) => list.filter((it) => it.id !== itemId) });
    says(c.id, team ? "No problem. I'm still looking into your question." : "No problem. What else can we help with?", { ms: 400 });
    if (waitsForTeam(c.items)) demoTeamReply(c.id);
  }

  async function sendAppeal(itemId: number, draft: AppealDraft): Promise<AppealSendResult> {
    const id = current.current?.id;
    if (!id) return "failed";
    const accountId = toAccountId(draft.accountId) ?? draft.accountId.trim().toUpperCase();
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
      setConversation(id, ap.conversationId);
      const reply = `Your appeal is sent. The team that placed the block will review it, and I'll reply in this chat${appeal.email ? ` and by email to ${appeal.email}` : ""}.`;
      update(id, { step: "appealSent", quiet: true, edit: (list) => list.filter((it) => it.id !== itemId), add: [{ kind: "appeal", appeal }, { kind: "msg", from: "bot", text: reply }] });
      watchAppeal(id, ap.conversationId, appeal);
      return "ok";
    } catch {
      return "failed";
    }
  }

  const cardOf = (id: string, a: Followed) => {
    const it = read(id)?.items.find((x) => x.kind === "appeal" && followKey(x.appeal) === followKey(a));
    return it?.kind === "appeal" ? it.appeal : null;
  };

  /** The decision, on the card and in words. Card, step and history change together, so they can't disagree (Hung, 2026-12-25). */
  function showDecision(id: string, a: Followed, d: Pick<SentAppeal, "status" | "decisionReason" | "decidedAt">) {
    const card = cardOf(id, a);
    if (!appealWatches.current.has(followKey(a)) || !card || isDecided(card)) return; // closing, deleted, or already shown
    update(id, {
      step: "appealDecided", team: true,
      edit: (list) => list.map((it) => (it.kind === "appeal" && followKey(it.appeal) === followKey(a) ? { ...it, appeal: { ...it.appeal, ...d } } : it)),
      add: d.status === "unblocked"
        // Solved, so it ends like any solved chat: the line, then the star rating (user, 2026-12-24).
        ? [
          { kind: "msg", from: "team", text: "Your account is unblocked. You can run ads on it again." },
          { kind: "event", tone: "solved", text: "Chat solved" },
          { kind: "rating", stars: null, comment: null, done: false },
        ]
        : [
          { kind: "msg", from: "team", text: `Your account stays blocked. Reason: ${d.decisionReason}` },
          { kind: "msg", from: "team", text: "This is our final decision on this block. You can still ask us about it here." },
        ],
    });
  }

  /**
   * Follows an appeal: the team's questions, the decision, and their replies after it. Also picks up again after a refresh or
   * a visit to another part of the site, so a decision made meanwhile still arrives.
   */
  function watchAppeal(id: string, conversation: ID | null, a: Followed, readUntil = 0) {
    const key = followKey(a);
    if (appealWatches.current.has(key)) return;
    // The sample data starts over on refresh and reuses ids: only trust an appeal sent at the same moment.
    const latest = async () => {
      const ap = await api.getAppeal(a.id).catch(() => null);
      return ap?.sentAt === a.sentAt ? ap : null;
    };
    const check = async () => {
      const ap = await latest();
      if (!ap || (ap.status !== "unblocked" && ap.status !== "kept_blocked")) return false;
      showDecision(id, a, { status: ap.status, decisionReason: ap.decisionReason, decidedAt: ap.decidedAt });
      return true;
    };
    let active = true;
    const seen = new Set<ID>();
    const showTeam = (list: Message[], next?: Step) => {
      const shown = new Set(read(id)?.items.map((it) => (it.kind === "msg" ? it.ref : undefined)));
      const add = list.map((m): NewItem => ({ kind: "msg", from: "team", text: m.text, ref: `${m.id} ${m.sentAt}` })).filter((m) => m.kind === "msg" && !shown.has(m.ref));
      if (add.length > 0) update(id, { step: next, team: true, add });
    };
    /** Team messages the customer hasn't got yet. The decision has its own wording, so its message isn't repeated. */
    const catchUp = async (c: Conversation) => {
      const fresh = c.messages.filter((m) => m.from === "team" && !seen.has(m.id));
      fresh.forEach((m) => seen.add(m.id));
      const ap = fresh.length > 0 ? await latest() : null;
      if (!ap || !active) return;
      const card = cardOf(id, a);
      // The decision's own message is the first one from the moment of deciding.
      const decision = ap.decidedAt ? c.messages.find((m) => m.from === "team" && m.sentAt >= ap.decidedAt!) : undefined;
      if (card && isDecided(card)) { showTeam(fresh.filter((m) => m.id !== decision?.id), "teamReplied"); return; }
      // Decided meanwhile: what they asked before deciding still comes first.
      showTeam(ap.decidedAt ? fresh.filter((m) => m.sentAt < ap.decidedAt!) : fresh);
      await check();
    };
    const unwatch = conversation === null ? () => {} : api.watchConversation(conversation, catchUp);
    // Picking up again: what they already read counts as seen, anything newer is shown now.
    if (conversation !== null && readUntil) api.getConversation(conversation).then(async (c) => {
      if (!(await latest()) || !active) return;
      c.messages.forEach((m) => { if (new Date(m.sentAt).getTime() <= readUntil) seen.add(m.id); });
      await catchUp(c);
    }).catch(() => {});
    // DEMO: see DEMO_DECIDE_MS. After a refresh the sample data no longer has the appeal, so the result is shown directly.
    const demo = !DEMO_TEAM_REPLY ? undefined : window.setTimeout(async () => {
      const card = cardOf(id, a);
      if (!card || isDecided(card) || await check()) return; // deleted, or decided already (also in another tab)
      const reason = a.accountId === DEMO_STAYS_BLOCKED ? "The ads still show a product that isn't allowed." : null;
      if (await latest()) api.decideAppeal({ side: "ecomdy", agentId: "a-minh" }, a.id, reason ? { unblock: false, reason } : { unblock: true }).catch(() => {});
      else showDecision(id, a, { status: reason ? "kept_blocked" : "unblocked", decisionReason: reason, decidedAt: new Date().toISOString() });
    }, Math.max(1500, DEMO_DECIDE_MS - (Date.now() - new Date(a.sentAt).getTime())));
    appealWatches.current.set(key, () => { active = false; unwatch(); clearTimeout(demo); });
  }

  const askAboutAppeal = () => { if (current.current) says(current.current.id, "Sure. What would you like to ask?", { ms: 400 }); };

  function skipEmail() {
    finishHandOff(push({ kind: "msg", from: "customer", text: "Skip email" }));
  }

  const ending: NewItem[] = [{ kind: "event", tone: "solved", text: "Chat solved" }, { kind: "rating", stars: null, comment: null, done: false }];

  /** Every finished chat ends the same way: the "Chat solved" line, then "How helpful was this chat?". */
  function solved() {
    const id = push({ kind: "msg", from: "customer", text: "That fixed it" }, "solved");
    const conversation = read(id)?.conversationId;
    if (conversation) api.setSolvedByCustomer(conversation, true).catch(() => {});
    says(id, SORTED, { add: ending, quiet: true });
  }

  function teamSolved() {
    if (current.current) update(current.current.id, { step: "solved", team: true, add: ending });
  }

  function rate(itemId: number, stars: RatingStars, comment: string | null, done: boolean) {
    const c = current.current;
    if (!c) return;
    update(c.id, { edit: (list) => list.map((it) => (it.id === itemId && it.kind === "rating" ? { ...it, stars, comment, done } : it)) });
    if (done && c.conversationId) api.rateConversation(c.conversationId, stars, comment).catch(() => {});
  }

  function stillNeedHelp() {
    const replied = current.current?.step === "teamReplied";
    const id = push({ kind: "msg", from: "customer", text: STILL_NEED_HELP }, replied ? "handed" : "thinking");
    if (!replied) { handOff(id); return; }
    const conversation = read(id)?.conversationId;
    if (conversation) api.setSolvedByCustomer(conversation, false).catch(() => {});
    says(id, "Tell us what's still not working and we'll pick it up here.");
  }

  function askSomethingElse() {
    const c = current.current;
    if (!c) return;
    setConversation(c.id, null); // a new question = a new request for the team
    update(c.id, { step: "ask" });
    says(c.id, "Sure. What else can we help with?", { ms: 400 });
  }

  const newChat = () => show(null);

  function openChat(id: string) {
    const saved = loadChats().find((c) => c.id === id);
    if (!saved) return;
    const c = { ...saved, unread: false };
    if (saved.unread) save(c);
    show(c);
  }

  function deleteChat(id: string) {
    stopDemoReply(id);
    if (id === current.current?.id) newChat();
    saveList((list) => list.filter((c) => c.id !== id));
  }

  function clearHistory() {
    newChat();
    saveList(() => []);
  }

  // ---------- Opening and leaving the site ----------

  /** Picks up what was still on its way when the page was last closed or refreshed. */
  function resume(c: SavedChat) {
    const last = c.items[c.items.length - 1];
    if (c.step === "thinking" && last?.kind === "msg") {
      if (last.from !== "customer") handOff(c.id, false);
      else if (last.text === STILL_NEED_HELP) handOff(c.id);
      else respond(c.id, last);
    } else if (c.step === "checking") {
      // The full email is never saved, so ask for it again.
      const from = lastWhere(c.items, isCustomer);
      update(c.id, { step: "email", edit: (list) => list.slice(0, from) });
    } else if (c.step === "solved" && last && isCustomer(last)) {
      update(c.id, { quiet: true, add: [{ kind: "msg", from: "bot", text: SORTED }, ...ending] }); // refreshed right after "That fixed it"
    } else if (c.step === "handed" && waitsForTeam(c.items)) demoTeamReply(c.id);
    for (const it of c.items) {
      if (it.kind === "appeal" && !isDecided(it.appeal)) watchAppeal(c.id, c.conversationId, it.appeal, Math.max(...c.items.map((x) => x.at ?? 0)));
    }
  }

  const back = useRef(sendUnsent);
  back.current = sendUnsent;
  useEffect(() => {
    api.listPopularSearches().then((q) => setSuggestions(q.slice(0, 4))).catch(() => setSuggestions([]));
    const on = () => { setOnline(true); back.current(); }, off = () => setOnline(false);
    // Another tab changed the chats: show the same here.
    const synced = () => {
      const list = loadChats();
      setHistory(list);
      const open = list.find((c) => c.id === current.current?.id);
      if (open && JSON.stringify(open) !== JSON.stringify(current.current)) show(open);
    };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener("storage", synced);
    const watches = appealWatches.current, running = timers.current, demos = demoReplies.current;
    loadChats().forEach(resume);
    if (navigator.onLine) back.current();
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      window.removeEventListener("storage", synced);
      visit.current++;
      watches.forEach((stop) => stop());
      watches.clear();
      running.forEach((t) => clearTimeout(t));
      running.clear();
      demos.clear();
      setTypingIn([]);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, when the site opens

  return {
    items, step, typing: chatId !== null && typingIn.includes(chatId), online, suggestions, chatId, history, unread: history.filter((c) => c.unread), setViewing,
    send, retry, start, skipEmail, solved, stillNeedHelp, askSomethingElse, newChat, openChat, deleteChat, clearHistory,
    rate, teamSolved,
    appeal: lastCard(items), appealDrafts: appealDrafts.current, startAppeal, cancelAppeal, sendAppeal, askAboutAppeal,
  };
}
