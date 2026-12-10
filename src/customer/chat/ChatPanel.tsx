import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type Ref } from "react";
import { Link } from "react-router-dom";
import { api } from "@shared/api";
import type { Article, Customer, HelpService, ID } from "@shared/types";
import { ArrowRightIcon, ArrowUpIcon, SearchIcon, CheckCircleIcon, ChevronRightIcon, ClockIcon, FileTextIcon, SquarePenIcon, TopicIcon, WifiOffIcon, XIcon } from "../components/Icons";
import type { ChatRequest } from "./ChatContext";
import { BotAvatar } from "../components/BotAvatar";
import { useFlowBorder } from "../lib/useFlowBorder";
import { bubbleClose, bubbleOpen, warmBubble } from "./bubbleOpen";
import s from "./ChatPanel.module.css";
import { ASSISTANT_NAME } from "../brand";

/** The chat's ring colours as a ramp: light electric blue → soft indigo → soft Ecomdy red (lighter tints of the
 *  bot's colours, to suit the light theme), so the border mixes blue and red. In "radiate" mode patches of the
 *  border shift between them in different places instead of travelling round. */
const CHAT_FLOW = ["#7aa7ff", "#7279f2", "#ff6b8f"];

/*
 * The website chat (wireframes A1–A9): email → topic or question → assistant answer with articles →
 * "That fixed it" / "I still need help" → hand-off to the support team, who reply in the same chat.
 *
 * The real assistant is built by another team. Until then the "answer" is the best-matching help article
 * from the fake API, and a DEMO team reply arrives a few seconds after a hand-off (see DEMO_TEAM_REPLY).
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** DEMO only: show what A8 (a person joins and replies) looks like. Remove when the real backend is in. */
const DEMO_TEAM_REPLY = true;

type From = "bot" | "customer" | "team";
type NewItem =
  | { kind: "msg"; from: From; text: string; sender?: string; articles?: Article[]; failed?: () => void }
  | { kind: "event"; tone: "joined" | "solved"; text: string }
  | { kind: "waiting"; email: string };
type Item = NewItem & { id: number; at: number };

/** Which quick replies show under the last message. */
type Step =
  | "email" // A1/A2: waiting for an email
  | "checking" // A3
  | "ask" // A4: topic chips + free text
  | "thinking" // assistant is typing
  | "answered" // A5: "That fixed it" / "I still need help"
  | "handed" // A7: the team has it; anything typed goes to them
  | "teamReplied" // A8
  | "solved"; // A6

interface PanelProps {
  ref: Ref<HTMLDivElement>;
  request: ChatRequest;
  open: boolean;
  closing: boolean;
  onClose: () => void;
  /** Closing animation finished (the window has shrunk into the bot's shape): swap it for the chat button. */
  onClosed: () => void;
}

export function ChatPanel({ ref, request, open, closing, onClose, onClosed }: PanelProps) {
  const uid = useId();
  const box = useRef<HTMLDivElement | null>(null);
  const flowRing = useRef<HTMLSpanElement>(null);
  const flowGlow = useRef<HTMLSpanElement>(null);
  useFlowBorder(box, [flowRing, flowGlow], CHAT_FLOW, 3000, "radiate"); // pauses by itself while the panel is hidden
  // Opening: a small bubble at the chat button slowly unfolds into the window (see bubbleOpen). Layout effect,
  // so the first frame on screen is already the bubble.
  const tint = useRef<HTMLSpanElement>(null);
  const botTint = useRef<HTMLSpanElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!open || !box.current) return;
    return bubbleOpen({ panel: box.current, tint: tint.current, botTint: botTint.current, face: face.current, ring: flowRing.current, glow: flowGlow.current }, 480);
  }, [open]);
  // Built ahead of time (hidden): make the opening shapes too while the page is idle, so the first open only
  // plays them.
  useEffect(() => {
    if (open || !box.current) return;
    const el = box.current;
    const run = () => warmBubble(el);
    if (typeof requestIdleCallback === "function") { const id = requestIdleCallback(run, { timeout: 2000 }); return () => cancelIdleCallback(id); }
    const t = window.setTimeout(run, 200);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, when built
  // Closing: the same morph backwards (ChatProvider hides the panel once it has finished, CLOSE_MS).
  useLayoutEffect(() => {
    if (!closing || !box.current) return;
    return bubbleClose({ panel: box.current, tint: tint.current, botTint: botTint.current, face: face.current, ring: flowRing.current, glow: flowGlow.current }, 480, onClosed);
  }, [closing]);
  // The panel's element goes to both the parent's ref and our own.
  const setRef = (el: HTMLDivElement | null) => {
    box.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) (ref as { current: HTMLDivElement | null }).current = el;
  };
  const [items, setItems] = useState<Item[]>([]);
  const [step, setStep] = useState<Step>("email");
  const [typing, setTyping] = useState<false | "bot" | "team">(false);
  const [draft, setDraft] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [topics, setTopics] = useState<HelpService[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  // Conversation facts that don't drive rendering.
  const customer = useRef<Customer | null>(null);
  const conversationId = useRef<ID | null>(null);
  const pendingQuestion = useRef<string | null>(null);
  const topicName = useRef<string | null>(null);
  const askedEmail = useRef(false);
  const handled = useRef(0);
  const nextId = useRef(1);
  const timers = useRef<number[]>([]);

  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const push = (...add: NewItem[]) =>
    setItems((list) => [...list, ...add.map((it) => ({ ...it, id: nextId.current++, at: Date.now() }) as Item)]);
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  // No clean-up on unmount: the panel stays mounted for the whole visit (and React's dev double-run would cancel them).

  useEffect(() => {
    api.listPopularSearches().then((q) => setSuggestions(q.slice(0, 3))).catch(() => setSuggestions([]));
    api.listHelpServices().then((all) => setTopics(all.filter((t) => t.group === "help"))).catch(() => setTopics([]));
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  // ---------- Assistant ----------

  /** The assistant "types" for a moment, then says something. */
  function botSays(item: Omit<Extract<NewItem, { kind: "msg" }>, "kind" | "from">, then?: () => void, ms = 700) {
    setTyping("bot");
    later(() => { setTyping(false); push({ kind: "msg", from: "bot", ...item }); then?.(); }, ms);
  }

  function askForEmail() {
    if (askedEmail.current) return;
    askedEmail.current = true;
    botSays({ text: "Before we start, what's your email? I use it to find your account, and to send you the team's reply if you leave the chat." }, () => setStep("email"), 500);
  }

  function greetAfterEmail() {
    if (pendingQuestion.current) {
      const q = pendingQuestion.current;
      pendingQuestion.current = null;
      answer(q);
    } else if (topicName.current) {
      botSays({ text: `Thanks, you're all set. What's happening with ${topicName.current.toLowerCase()}? Tell me in a sentence.` }, () => setStep("ask"));
    } else {
      botSays({ text: "Thanks, you're all set. What can I help you with? Pick a topic or type your question." }, () => setStep("ask"));
    }
  }

  /** Sends the customer's question to the conversation (creating it the first time). Throws if it fails. */
  async function record(text: string) {
    if (!navigator.onLine) throw new Error("offline");
    if (!conversationId.current && customer.current) {
      const c = await api.startConversation({ customer: customer.current, productId: null, entry: "website", issueType: null, text });
      conversationId.current = c.id;
    } else if (conversationId.current) {
      await api.sendCustomerMessage(conversationId.current, text);
    }
  }

  /** A5: best-matching article as the answer, or straight to the team when nothing matches. */
  async function answer(q: string) {
    setStep("thinking");
    setTyping("bot");
    try {
      await record(q);
      const found = await api.searchArticles(q);
      setTyping(false);
      if (found.length > 0) {
        push({ kind: "msg", from: "bot", text: found[0].summary, articles: found.slice(0, 3) });
        setStep("answered");
      } else {
        push({ kind: "msg", from: "bot", text: "I don't have an answer for that one, so I've passed it to our support team." });
        handOff(false);
      }
    } catch {
      setTyping(false);
      markLastFailed(() => answer(q));
      setStep("ask");
    }
  }

  /** A9: the customer's last message didn't go through. Shows "Not sent · Try again" under it. */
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

  /** A7: the team takes over. With `announce`, the assistant says so first. */
  function handOff(announce = true) {
    const finish = () => {
      push({ kind: "waiting", email: customer.current?.email ?? "" });
      setStep("handed");
      if (conversationId.current) api.setSolvedByCustomer(conversationId.current, false).catch(() => {});
      if (DEMO_TEAM_REPLY) demoTeamReply();
    };
    if (announce) botSays({ text: "No problem. I've passed this to our support team, and a person will reply right here." }, finish);
    else finish();
  }

  /** DEMO: a team member joins and replies, like a real hand-off (A8). */
  function demoTeamReply() {
    later(() => {
      push({ kind: "event", tone: "joined", text: "Linh from the support team joined" });
      setTyping("team");
      later(() => {
        setTyping(false);
        push({
          kind: "msg", from: "team", sender: "Linh · Support team",
          text: "Hi, Linh here. I'm looking into this now. Could you tell me when it started, and send the ad account ID if it's about an account?",
        });
        setStep("teamReplied");
      }, 2200);
    }, 6000);
  }

  // ---------- Hand-overs from the website ----------

  useEffect(() => {
    if (handled.current === request.seq) return;
    handled.current = request.seq;
    const { question, serviceName, readArticleTitle } = request;
    if (serviceName) topicName.current = serviceName;
    const asks = question?.trim();
    const read = readArticleTitle ? `I read “${readArticleTitle}”, but it didn't answer my question.` : null;

    if (read) push({ kind: "msg", from: "customer", text: read });
    if (asks) push({ kind: "msg", from: "customer", text: asks });

    if (!customer.current) {
      if (asks) pendingQuestion.current = asks;
      askForEmail();
      return;
    }
    if (asks && (step === "handed" || step === "teamReplied")) record(asks).catch(() => markLastFailed(() => record(asks)));
    else if (asks) answer(asks);
    else if (read) botSays({ text: "Thanks for letting me know. Tell me what's still not working and I'll help." }, () => setStep("ask"));
    else if (serviceName) botSays({ text: `What's happening with ${serviceName.toLowerCase()}? Tell me in a sentence.` }, () => setStep("ask"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  // ---------- Customer actions ----------

  async function submitEmail(value: string) {
    const email = value.trim();
    if (!EMAIL.test(email)) { setEmailError(true); input.current?.focus(); return; }
    setEmailError(false);
    setDraft("");
    push({ kind: "msg", from: "customer", text: email });
    setStep("checking");
    setTyping("bot");
    try {
      if (!navigator.onLine) throw new Error("offline");
      customer.current = await api.checkEmail(email);
      setTyping(false);
      greetAfterEmail();
    } catch {
      setTyping(false);
      setStep("email");
      markLastFailed(() => { setItems((l) => l.slice(0, -1)); submitEmail(email); });
    }
  }

  function send(e?: FormEvent) {
    e?.preventDefault();
    if (step === "email" || step === "checking") { submitEmail(draft); return; }
    const text = draft.trim();
    if (!text || step === "thinking") return;
    setDraft("");
    push({ kind: "msg", from: "customer", text });
    if (step === "handed" || step === "teamReplied") {
      // The team has it: messages go to them, the assistant stays quiet.
      record(text).catch(() => markLastFailed(() => record(text)));
      return;
    }
    answer(text);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
  }

  function pickTopic(t: HelpService) {
    push({ kind: "msg", from: "customer", text: t.name });
    topicName.current = t.name;
    setStep("thinking");
    setTyping("bot");
    api.listArticles({ serviceId: t.id })
      .then((list) => {
        setTyping(false);
        push({ kind: "msg", from: "bot", text: `Here's what people ask most about ${t.name.toLowerCase()}. If none of these fit, tell me what's happening.`, articles: list.slice(0, 3) });
        setStep("ask");
      })
      .catch(() => { setTyping(false); markLastFailed(() => pickTopic(t)); setStep("ask"); });
  }

  function solved() {
    push({ kind: "msg", from: "customer", text: "That fixed it" });
    if (conversationId.current) api.setSolvedByCustomer(conversationId.current, true).catch(() => {});
    botSays({ text: "Great, glad that's sorted." }, () => {
      push({ kind: "event", tone: "solved", text: "Marked as solved" });
      setStep("solved");
    });
  }

  function stillNeedHelp() {
    push({ kind: "msg", from: "customer", text: "I still need help" });
    if (step === "teamReplied") {
      if (conversationId.current) api.setSolvedByCustomer(conversationId.current, false).catch(() => {});
      botSays({ text: "Tell Linh what's still not working and they'll pick it up here." }, () => setStep("handed"));
    } else handOff();
  }

  function askSomethingElse() {
    conversationId.current = null; // a new question = a new request for the team
    botSays({ text: "Sure. What else can I help with?" }, () => setStep("ask"), 400);
  }

  /** Welcome screen: tapping a popular question sends it, like typing it. */
  function suggest(q: string) {
    push({ kind: "msg", from: "customer", text: q });
    if (!customer.current) {
      pendingQuestion.current = q;
      if (askedEmail.current) botSays({ text: "Got it. Just type your email first and I'll look into it." }, () => setStep("email"), 500);
      else askForEmail();
      return;
    }
    if (step === "handed" || step === "teamReplied") record(q).catch(() => markLastFailed(() => record(q)));
    else answer(q);
  }

  function newChat() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setTyping(false);
    setItems([]);
    conversationId.current = null;
    pendingQuestion.current = null;
    topicName.current = null;
    if (customer.current) botSays({ text: "New chat started. What can I help you with?" }, () => setStep("ask"), 300);
    else { askedEmail.current = false; askForEmail(); }
    input.current?.focus();
  }

  // ---------- Focus + scrolling ----------

  useEffect(() => {
    if (open && !closing) input.current?.focus({ preventScroll: true });
  }, [open, closing, request]);

  useLayoutEffect(() => {
    const el = scroller.current;
    // Until the customer types anything, keep the welcome screen in view from the top.
    if (el) el.scrollTo({ top: items.some((it) => it.kind === "msg" && it.from === "customer") ? el.scrollHeight : 0, behavior: items.length > 1 ? "smooth" : "auto" });
  }, [items, typing, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // ---------- Render ----------

  const lastMsg = [...items].reverse().find((it) => it.kind === "msg");
  const isEmail = step === "email" || step === "checking";
  const started = items.length > 0;
  const hasAsked = items.some((it) => it.kind === "msg" && it.from === "customer" && it.text !== "" && !EMAIL.test(it.text));
  const placeholder = isEmail ? "name@company.com" : step === "handed" || step === "teamReplied" ? "Reply to the support team…" : "Type your question…";
  const closeOnPhone = () => { if (matchMedia("(max-width: 767px)").matches) onClose(); };

  return (
    <div
      ref={setRef}
      className={[s.panel, closing && s.closing].filter(Boolean).join(" ")}
      role="dialog"
      aria-labelledby={`${uid}-title`}
      hidden={!open}
    >
      <span ref={flowGlow} className={s.flowGlow} aria-hidden="true" />
      <span ref={flowRing} className={s.flowRing} aria-hidden="true" />
      <span ref={tint} className={s.bubbleTint} aria-hidden="true" />
      <span ref={botTint} className={`${s.bubbleTint} ${s.bubbleBot}`} aria-hidden="true" />
      {/* The bot itself, exactly where (and as) the chat button's bot sits, resting: the bubble turns into it
          as the chat closes, and grows out of it as the chat opens (bubbleOpen.ts fades it). */}
      <span ref={face} className={s.bubbleFace} aria-hidden="true"><BotAvatar size={68} resting eyesClosed={closing} /></span>
      <header className={s.head}>
        <span className={s.avatar}><BotAvatar size={42} /><span className={s.onlineDot} aria-hidden="true" /></span>
        <span className={s.headText}>
          <h2 id={`${uid}-title`} className={s.title}>{ASSISTANT_NAME}</h2>
          <span className={s.status}>
            {typing === "team" || step === "teamReplied" || step === "handed" ? "Support team is on this chat" : "Online · answers in seconds"}
          </span>
        </span>
        {started && (
          <button type="button" className={s.iconBtn} onClick={newChat} aria-label="Start a new chat" title="Start a new chat">
            <SquarePenIcon size={18} />
          </button>
        )}
        <button type="button" className={s.iconBtn} onClick={onClose} aria-label="Close chat" title="Close (Esc)">
          <XIcon size={20} />
        </button>
      </header>

      {!online && (
        <p className={s.offline} role="status"><WifiOffIcon size={16} /> You're offline. Messages send when you're back.</p>
      )}

      <div ref={scroller} className={s.body}>
        <div className={s.intro}>
          <BotAvatar size={84} glow className={s.introBot} />
          <p className={s.introTitle}>Hi, I'm {ASSISTANT_NAME}.<br />How can I help?</p>
        </div>

        {!hasAsked && suggestions.length > 0 && (
          <div className={s.suggest}>
            <p className={s.suggestLabel}>FAQ</p>
            <ul>
              {suggestions.map((q) => (
                <li key={q}>
                  <button type="button" className={s.suggestBtn} onClick={() => suggest(q)}>
                    <SearchIcon size={16} /><span>{q}</span><ArrowRightIcon size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <ol className={s.log} role="log" aria-live="polite" aria-label="Conversation">
          {items.map((it, i) => {
            if (it.kind === "event") {
              return (
                <li key={it.id} className={[s.event, it.tone === "solved" && s.eventSolved].filter(Boolean).join(" ")}>
                  <span>{it.tone === "solved" && <CheckCircleIcon size={14} />} {it.text}</span>
                </li>
              );
            }
            if (it.kind === "waiting") {
              // Amber = a real status (Waiting). Reply time TO CONFIRM: same figure as the help home's hero pill.
              return (
                <li key={it.id} className={s.waiting}>
                  <span className={s.waitingIcon} aria-hidden="true"><ClockIcon size={18} /></span>
                  <span>
                    <strong>Waiting for the support team</strong>
                    <span>Usually replies in about 4 hours. If you leave, we'll email {it.email || "you"}.</span>
                  </span>
                </li>
              );
            }
            const isLast = it === lastMsg;
            const prev = items[i - 1];
            const firstOfRun = !(prev && prev.kind === "msg" && prev.from === it.from);
            const hasArticles = !!it.articles && it.articles.length > 0;
            return (
              <li key={it.id} className={[s.msg, s[it.from], firstOfRun && s.runStart].filter(Boolean).join(" ")}>
                {it.from === "team" && firstOfRun && <span className={s.sender}>{it.sender}</span>}
                <div className={s.bubble}>
                  {it.text}
                </div>
                {hasArticles && (
                  <ul className={s.articles} aria-label="Help articles">
                    {(it.articles ?? []).map((a) => (
                      <li key={a.id}>
                        <Link to={`/help/articles/${a.slug}`} className={s.article} onClick={closeOnPhone}>
                          <FileTextIcon size={16} />
                          <span>{a.title}</span>
                          <ChevronRightIcon size={16} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                {it.failed && (
                  <span className={s.failed} role="alert">
                    ⚠ Not sent. <button type="button" onClick={it.failed}>Try again</button>
                  </span>
                )}
                {isLast && !typing && quickReplies()}
              </li>
            );
          })}
          {typing && (
            <li className={[s.msg, typing === "team" ? s.team : s.bot].join(" ")}>
              <span className={s.typing} aria-label={typing === "team" ? "Linh is typing" : "The assistant is typing"}>
                <i /><i /><i />
              </span>
            </li>
          )}
        </ol>
      </div>

      <form className={s.composer} onSubmit={send} noValidate>
        {emailError && <p id={`${uid}-err`} className={s.error} role="alert">⚠ Enter an email like name@company.com</p>}
        <div className={[s.field, emailError && s.fieldError].filter(Boolean).join(" ")}>
          <label htmlFor={`${uid}-input`} className="sr-only">{isEmail ? "Your email" : "Your message"}</label>
          <textarea
            ref={input}
            id={`${uid}-input`}
            className={s.input}
            rows={1}
            value={draft}
            placeholder={placeholder}
            inputMode={isEmail ? "email" : "text"}
            autoComplete={isEmail ? "email" : "off"}
            spellCheck={!isEmail}
            enterKeyHint="send"
            aria-invalid={emailError || undefined}
            aria-describedby={emailError ? `${uid}-err` : undefined}
            onChange={(e) => { setDraft(e.target.value); if (emailError) setEmailError(false); }}
            onKeyDown={onKeyDown}
          />
          <button type="submit" className={s.send} aria-label={isEmail ? "Continue" : "Send"} disabled={step === "checking" || step === "thinking"}>
            <ArrowUpIcon size={18} />
          </button>
        </div>
        <p className={s.footnote}>AI assistant · a person from our team joins when needed</p>
      </form>
    </div>
  );

  function quickReplies() {
    if (step === "ask" && topics.length > 0 && !topicName.current) {
      return (
        <div className={s.chips}>
          {topics.map((t) => (
            <button key={t.id} type="button" className={s.chip} onClick={() => pickTopic(t)}>
              <TopicIcon slug={t.slug} size={16} /> {t.name}
            </button>
          ))}
        </div>
      );
    }
    if (step === "answered" || step === "teamReplied") {
      return (
        <div className={s.replies}>
          <button type="button" className={s.replySecondary} onClick={solved}>That fixed it</button>
          <button type="button" className={s.replyPrimary} onClick={stillNeedHelp}>I still need help</button>
        </div>
      );
    }
    if (step === "solved") {
      return (
        <div className={s.replies}>
          <button type="button" className={s.replySecondary} onClick={askSomethingElse}>Ask something else</button>
        </div>
      );
    }
    return null;
  }
}
