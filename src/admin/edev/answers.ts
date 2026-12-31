/**
 * EVERYTHING eDev CAN SAY, and how it finds the right answer. This is the only file to edit for wording.
 *
 *   1. TOPICS      what people ask about, how they ask it, and the answers
 *   2. WORDS       words eDev can explain (authorised, settled, pending…)
 *   3. CARDS       the facts of each sample request, so every topic fits every request
 *   4. DEMO        extra-good answers written by hand for #c-25 and #c-12
 *   5. SMALL TALK  hi, thanks, who are you, and what to say when it doesn't know
 *   6. FOLLOW-UPS  why?, simpler, shorter, friendlier, say sorry, in Vietnamese
 *   7. MATCHING    how typed words are compared (you rarely need to touch this)
 *
 * TO ADD A WAY OF ASKING: add a line to `ask`. Every word in the line must be in the question; `a|b` means either one.
 *   "why stuck|slow" matches "Why is this SO slow??". Capitals, punctuation, order and small typos don't matter.
 * TO ADD A TOPIC: copy a block in TOPICS and give it a new name. It needs 3 wordings (`say`), plus the versions for
 *   follow-ups (`simple`, `short`, `because`, `vi`).
 *
 * RULES FOR THE WORDING
 * - Answer first, then the reason. Under 60 words. Short words.
 * - Never make up a policy, price, date or product fact. Say who could check instead.
 * - Messages to a partner's customer never name Ecomdy or our staff (the reply box refuses to send those).
 * - Customers and staff are "they": the data doesn't tell us more.
 */
import type { EdevRequest } from "./request";

type R = EdevRequest;
type Say = (r: R) => string;

export type Tone = "plain" | "friendly" | "sorry";
/** "because" = the answer to "why?". */
export type Size = "full" | "simple" | "short" | "because";
export type Lang = "en" | "vi";

/** A message the admin can send to the customer, in every version the follow-ups can ask for. */
interface Message {
  plain: [string, string, string];
  friendly: string; sorry: string; short: string;
  vi: string; viFriendly: string; viSorry: string; viShort: string;
}

interface Topic {
  /** How people ask. See the top of this file. */
  ask: string[];
  /** The same question, as a button. */
  button: Say;
  /** 3 wordings, used in turn. */
  say: [Say, Say, Say];
  /** "Explain simpler" · "Shorter" · "Why?" · "In Vietnamese". */
  simple: Say; short: Say; because: Say; vi: Say;
  /** "Reply you can send". Only where a message to the customer helps. */
  message?: (r: R) => Message;
}

// ---------- Small helpers for the wording ----------

const Up = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const low1 = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
/** "Khoa", or "the customer" when we have no name. Who(r) starts a sentence. */
const who = (r: R) => r.name ?? "the customer";
const Who = (r: R) => Up(who(r));
const whose = (r: R) => `${who(r)}'s`;
const whoVi = (r: R) => r.name ?? "khách";
const WhoVi = (r: R) => Up(whoVi(r));
const card = (r: R): Card => CARDS[r.id] ?? basicCard(r);
/** The first sentence only. */
const first = (t: string) => t.split(/(?<=[.!?])\s+/)[0];

/** "5h" → "5 hours". "1 working day" stays. */
const span = (t: string) => t.replace(/^(\d+)h$/, (_, n) => `${n} ${n === "1" ? "hour" : "hours"}`).replace(/^(\d+)m$/, (_, n) => `${n} ${n === "1" ? "minute" : "minutes"}`);
const spanVi = (t: string) => t.replace(/^(\d+)h$/, "$1 giờ").replace(/^(\d+)m$/, "$1 phút").replace(/^(\d+) working days?$/, "$1 ngày làm việc");
/** What we owe the customer: a reply, or a decision on an appeal. */
const owed = (r: R) => (r.appeal ? "decision" : "reply");

/** "the reply is already 5 hours late" (no capital, no full stop). "" when there's no clock. */
function clock(r: R): string {
  if (r.solved) return "it's already solved";
  if (r.waiting) return "the clock is paused until they answer";
  const late = r.due.match(/^Late by (.+)$/)?.[1];
  if (late) return `the ${owed(r)} is already ${span(late)} late`;
  const left = r.due.match(/^Due in (.+)$/)?.[1];
  if (left) return `the ${owed(r)} is due in ${span(left)}`;
  return r.replied ? "our last reply has gone out, so nothing is overdue" : "";
}
function clockVi(r: R): string {
  if (r.solved) return "yêu cầu này đã được giải quyết";
  if (r.waiting) return "thời hạn đang tạm dừng cho đến khi khách trả lời";
  const what = r.appeal ? "quyết định" : "phản hồi";
  const late = r.due.match(/^Late by (.+)$/)?.[1];
  if (late) return `${what} đã trễ ${spanVi(late)}`;
  const left = r.due.match(/^Due in (.+)$/)?.[1];
  if (left) return `còn ${spanVi(left)} để gửi ${what}`;
  return r.replied ? "mình đã trả lời rồi nên chưa có gì bị trễ" : "";
}
/** "The reply is already 5 hours late." or "". */
const Clock = (r: R) => (clock(r) ? `${Up(clock(r))}.` : "");
const ClockVi = (r: R) => (clockVi(r) ? `${Up(clockVi(r))}.` : "");
const owns = (r: R) => (r.mine ? "You own it" : `${r.owner} owns it`);
const ownsVi = (r: R) => (r.mine ? "Bạn đang phụ trách" : `${r.owner} đang phụ trách`);
/** "You own it now, and the reply is already 5 hours late." */
const now = (r: R) => (r.solved ? "It's solved now." : `${owns(r)} now${clock(r) ? `, and ${clock(r)}` : ""}.`);
const nowVi = (r: R) => (r.solved ? "Yêu cầu đã được giải quyết." : `${ownsVi(r)}${clockVi(r) ? `, và ${clockVi(r)}` : ""}.`);

const lastFrom = (r: R, from: "customer" | "chatbot" | "staff") => [...r.messages].reverse().find((m) => m.from === from);
const firstMessage = (r: R) => r.messages.find((m) => m.from === "customer")?.text ?? r.title;
const lastWords = (r: R) => lastFrom(r, "customer")?.text ?? r.title;
/** "Tuan at Nova Growth", "Linh", or "you". */
const person = (r: R, name: string, company: string) => (company ? `${name} at ${company}` : name === r.me ? "you" : name);
const nobodyReplied = (r: R) => !r.messages.some((m) => m.from === "staff");
const askedForMoney = (r: R) => r.messages.some((m) => m.from === "customer" && /refund|money back|balance back|charged twice/i.test(m.text));
/** Quotes stay short, so an answer never turns into a wall of text. */
const quoted = (t: string, max = 110) => `“${t.length > max ? `${t.slice(0, max).replace(/\s+\S*$/, "")}…` : t}”`;

/** "Tuan at Nova Growth looked at it, then passed it to us on 30 Dec." */
function steps(r: R): string {
  const replies = r.messages.filter((m) => m.from === "staff");
  const last = replies.at(-1);
  const e = r.escalation;
  if (e?.by && replies.some((m) => m.name === e.by)) {
    const ours = last && !last.company ? ` ${Up(person(r, last.name, ""))} replied after that.` : "";
    return `${e.by} at ${r.partner} looked at it, then passed it to us on ${e.day}.${ours}`;
  }
  const up = e ? (e.auto ? `${r.partner} didn't reply in time, so it came to us on ${e.day}.` : `${e.by} at ${r.partner} passed it to us on ${e.day}.`) : "";
  const said = last ? `${Up(person(r, last.name, last.company))} replied${r.waiting ? " and asked for more details" : ""}.` : "Nobody on the team has replied yet.";
  return `${up} ${said}`.trim();
}
/** Has someone answered since the customer last wrote? */
function afterCustomer(r: R): string {
  const m = r.messages.at(-1);
  if (r.solved) return "It's solved now.";
  if (m?.from === "staff") return `${Up(person(r, m.name, m.company))} replied after that.`;
  return r.appeal ? "They're waiting for a decision." : "Nobody on the team has answered that yet.";
}
/** Email, account and product. */
function details(r: R): string {
  const email = r.email ? `Email ${r.email} (${r.emailTag === "verified" ? "verified" : "no account found with it"}).` : "They gave no email, so replies only go to the chat.";
  const rest = [r.accountId && `account ${r.accountId}`, r.product && `product ${r.product}`].filter(Boolean).join(", ");
  return `${email}${rest ? ` ${Up(rest)}.` : ""}`;
}

/**
 * Builds all versions of a customer message from its middle part.
 * Write `body` so it works after "Hi Khoa, thanks for waiting." and never starts with "Thanks".
 */
function message(r: R, body: string, bodyVi: string): Message {
  const hi = `Hi ${r.name ?? "there"}`;
  const chao = `Chào ${r.name ?? "bạn"}`;
  const low = (t: string) => (/^(I\b|I'|TikTok|[A-Z]{2})/.test(t) ? t : low1(t));
  // Short: the question if there is one, otherwise the first sentence and a promise to come back.
  const brief = (t: string, later: string) => {
    const lines = t.split(/(?<=[.!?])\s+/);
    return lines.find((l) => l.endsWith("?")) ?? (lines.length > 1 ? `${lines[0]} ${later}` : t);
  };
  // While we wait for the customer's answer, "thanks for waiting" would be the wrong way round.
  const ours = !r.waiting;
  return {
    plain: [`${hi}, ${ours ? "thanks for waiting" : "just checking in"}. ${body}`, `${hi}, ${low(body)}`, `${hi}, ${ours ? "here's a quick update" : "a quick reminder"}. ${body}`],
    friendly: `${hi}! ${ours ? "Thanks so much for your patience." : "Hope your day is going well."} ${body} If anything else comes up, just message me here.`,
    sorry: `${hi}, I'm really sorry about this${ours ? ", and for the wait" : ""}. ${body}`,
    short: `${hi}, ${low(brief(body, "I'll update you here."))}`,
    vi: `${chao}, ${ours ? "cảm ơn bạn đã chờ" : "mình nhắn lại để hỏi thăm bạn một chút"}. ${bodyVi}`,
    viFriendly: `${chao}! ${ours ? "Cảm ơn bạn rất nhiều vì đã kiên nhẫn chờ." : "Chúc bạn một ngày tốt lành."} ${bodyVi} Nếu cần thêm gì, bạn cứ nhắn mình ở đây nhé.`,
    viSorry: `${chao}, mình rất xin lỗi về sự cố này${ours ? " và vì đã để bạn phải chờ" : ""}. ${bodyVi}`,
    viShort: `${chao}, ${low(brief(bodyVi, "Mình sẽ cập nhật cho bạn ở đây."))}`,
  };
}
const solvedMessage = (r: R) => message(r,
  "Everything on this request is done now. If something still doesn't look right, reply here and I'll check it again.",
  "Yêu cầu của bạn đã được xử lý xong. Nếu vẫn còn gì chưa đúng, bạn trả lời ở đây để mình kiểm tra lại nhé.");

// ---------- 1. TOPICS ----------
// If two topics match equally well, the one higher up wins.

const TOPICS = {
  // "why cant we see the payment provders side"
  provider: {
    ask: ["payment provider", "provider", "cant|cannot see payment side", "see provider side", "nha cung cap"],
    button: () => "What does the payment provider say?",
    say: [
      (r) => card(r).money
        ? `I can't tell from this request. Nothing here shows what the payment provider sees, or who has access to it. I'd start with ${card(r).payTeam ?? card(r).team}.`
        : `There's no payment provider in this one. ${Who(r)} wrote in about ${card(r).problem}. Were you thinking of another request?`,
      (r) => card(r).money
        ? `The request doesn't show the provider's side, so I don't know what's there. I'd ask ${card(r).payTeam ?? card(r).team} to look it up${r.accountId ? ` for account ${r.accountId}` : ""}.`
        : `That doesn't come up here. This request is about ${card(r).problem}, so the provider can't help with it.`,
      (r) => card(r).money
        ? `Good question, but that part is missing here. The notes and the chat don't say what the provider sees. ${Up(card(r).payTeam ?? card(r).team)} could find out.`
        : `I don't think the payment provider matters here. This one is about ${card(r).problem}.`,
    ],
    simple: (r) => (card(r).money ? `We only see our own side of the payment here. Ask ${card(r).payTeam ?? card(r).team} to check the other side.` : `This one isn't about a payment. It's about ${card(r).problem}.`),
    short: (r) => (card(r).money ? `I can't see that here. Ask ${card(r).payTeam ?? card(r).team}.` : "There's no payment provider in this request."),
    because: (r) => (card(r).money ? "I went through the chat and the notes, and none of them show the provider's side. I'd rather say that than guess." : "I looked through the chat and the notes, and nobody mentions a payment that went wrong."),
    vi: (r) => (card(r).money
      ? `Mình không thấy thông tin này trong yêu cầu. Không có ghi chú nào cho biết phía nhà cung cấp thanh toán đang thấy gì. Bạn nên hỏi ${card(r).payTeam ? "đội thanh toán của Ecomdy" : card(r).teamVi}.`
      : `Yêu cầu này không liên quan đến nhà cung cấp thanh toán. ${WhoVi(r)} đang hỏi về ${card(r).problemVi}.`),
  },

  // "whats our refund policy". Never invent a policy here.
  refund: {
    ask: ["refund", "refunds|refunded|refunding", "refund policy", "refund rules", "money back", "give back money", "reimburse", "hoan tien"],
    button: () => "What about a refund?",
    say: [
      (r) => `I don't know our refund policy, so I won't guess. Ecomdy billing could tell you for sure. ${card(r).refund ?? (askedForMoney(r) ? `${Who(r)} did bring up money, so I'd ask before you reply.` : `${Who(r)} hasn't asked for a refund here, so you may not need it.`)}`,
      (r) => `That's one to check with Ecomdy billing. The policy isn't in this request, and a wrong answer about money is hard to take back. ${card(r).refund ?? (askedForMoney(r) ? "I'd hold off on promising anything until they answer." : "The good news is that nobody has asked for one so far.")}`,
      (r) => `I'm not sure, and I'd rather say so than make up a rule. Ask Ecomdy billing. ${card(r).refund ?? `If ${who(r)} asks, you can say you're checking and will come back to them.`}`,
    ],
    simple: () => "I don't know the refund rules. Ecomdy billing does. Ask them before you promise any money back.",
    short: () => "I don't know. Please ask Ecomdy billing.",
    because: () => "Refund rules aren't written anywhere in this request. If I guessed and you passed it on, it would sound like a promise.",
    vi: () => "Mình không biết chính sách hoàn tiền nên không dám đoán. Bạn hãy hỏi bộ phận thanh toán của Ecomdy trước khi hứa với khách nhé.",
  },

  // "when will it be fixed". Never invent a time here.
  time: {
    ask: ["when fixed|fix|ready|done|solved|finished|over|resolved|answer|arrive|sorted|unblocked|back", "how long", "how soon", "when will|can|does", "eta", "how much time", "how many days|hours", "take long", "what time", "bao gio", "khi nao", "bao lau"],
    button: () => "How long will this take?",
    say: [
      (r) => r.solved ? "It's already done. This request is solved, so there's nothing left to wait for."
        : r.waiting ? `That depends on ${who(r)} now. We asked them something, and the clock is paused until they answer. After that, ${card(r).team} could give you a better idea.`
        : `I don't know, and nobody has given a date in this request. ${Up(card(r).team)} could tell you more. ${Clock(r)} I'd send ${who(r)} an update even without a date.`,
      (r) => r.solved ? "No more waiting on this one. It's solved."
        : `No date yet, sorry. I'd ask ${card(r).team} before you tell ${who(r)} anything about timing. ${Clock(r)}`,
      (r) => r.solved ? "It's finished already, so there's no time to give."
        : `I can't say, and I don't want to guess. The next answer has to come from ${r.waiting ? who(r) : card(r).team}. Until then, the only safe promise is an update.`,
    ],
    simple: (r) => (r.solved ? "It's already fixed." : `I don't know when. ${r.waiting ? `${Who(r)} has to answer us first.` : `${Up(card(r).team)} has to look first.`}`),
    short: (r) => (r.solved ? "It's already solved." : "I don't know yet. Nobody has given a date."),
    because: (r) => (r.solved ? "The status on this page is Solved." : `There's no date in the chat or the notes. If I made one up and it slipped, ${who(r)} would be let down twice.`),
    vi: (r) => (r.solved ? "Yêu cầu này đã được giải quyết rồi." : `Mình chưa biết, và trong yêu cầu cũng chưa ai đưa ra ngày cụ thể. ${r.waiting ? `Mình đang chờ ${whoVi(r)} trả lời.` : `Bạn nên hỏi ${card(r).teamVi} trước khi hẹn với khách. ${ClockVi(r)}`}`),
    message: (r) => (r.solved ? solvedMessage(r) : r.waiting ? message(r,
      "I can't give you a time yet, because I need your answer to my last message first. Once I have it, I can look into this and tell you more here.",
      "Mình chưa thể cho bạn thời gian cụ thể vì cần câu trả lời của bạn cho tin nhắn trước. Khi có, mình sẽ kiểm tra tiếp và báo bạn ở đây.") : message(r,
      "I don't have an exact time for you yet, and I don't want to guess. I'm checking it now, and I'll tell you here as soon as I know.",
      "Hiện mình chưa có thời gian chính xác và không muốn đoán bừa. Mình đang kiểm tra và sẽ báo bạn ở đây ngay khi có tin.")),
  },

  // "what do i tell them"
  tell: {
    ask: ["what|how say|tell|write|reply|respond|answer|send", "tell customer|them|him|her", "reply|respond|answer|write customer|them|back|him|her|to", "write|draft|suggest|give|need|make message|reply|response|answer|email", "say customer|them|to", "what update customer", "help write|reply", "nen noi", "noi gi", "tra loi khach", "tra loi the nao", "viet tin nhan"],
    button: (r) => `What do I tell ${who(r)}?`,
    say: [
      (r) => r.solved ? `Not much, because it's solved. If you want to close the loop with ${who(r)}, this works.` : r.waiting ? "We've already asked them something, so it's their turn. If they've gone quiet, this works as a friendly reminder."
        : `Say what we know and what happens next, and leave out any date. ${r.replied ? "They already have a message from us, so only send this if it adds something." : "Do the check first, so it's true when you send it."}`,
      (r) => r.solved ? "It's done, so keep it light. Something like this." : "Keep it short and honest. This one doesn't promise anything we can't keep.",
      (r) => r.solved ? `${Who(r)} already has the answer. A short check-in is enough.` : `Here's how I'd put it. It tells ${who(r)} you're on it, without a date we don't have.`,
    ],
    simple: (r) => `Here's a simpler one for ${who(r)}.`,
    short: (r) => `Here's the short one for ${who(r)}.`,
    because: (r) => (r.solved ? "The request is solved, so a long message would only confuse things." : "People stay calmer when they know what's happening and what comes next. I left out dates and amounts because the request doesn't give us any."),
    vi: (r) => `Đây là tin nhắn tiếng Việt cho ${whoVi(r)}.`,
    message: (r) => (r.solved ? solvedMessage(r) : message(r, card(r).message, card(r).messageVi)),
  },

  // Partner requests: "why was this escalated"
  escalated: {
    ask: ["why escalated|escalate", "why is|was|did this|it|they escalated|escalate", "who escalated", "escalation note|reason", "why passed|come|came|sent us|here|ecomdy", "why partner cant|cannot|couldnt"],
    button: () => "Why was this escalated?",
    say: [
      (r) => !r.escalation ? `It wasn't. ${r.name ?? "This person"} is our own customer, so the request came straight to us.`
        : r.escalation.auto ? `Nobody pressed the button. It moved to us automatically because ${r.partner} didn't reply in time.`
        : `${r.escalation.by} at ${r.partner} passed it to us with this note: ${quoted(r.escalation.note, 170)}`,
      (r) => !r.escalation ? "No escalation here. This one came to us directly, without a partner in between."
        : r.escalation.auto ? `It was late at ${r.partner}, so the system sent it up. That means nobody left a note about what they tried.`
        : `Because ${r.partner} couldn't finish it. ${r.escalation.by} wrote: ${quoted(r.escalation.note, 170)}`,
      (r) => !r.escalation ? `It didn't go through a partner. ${Who(r)} is with Ecomdy directly.`
        : r.escalation.auto ? `Time ran out at ${r.partner}. Late requests can move to us on their own, so don't read too much into it.`
        : `${r.partner} got as far as they could, then ${r.escalation.by} sent it up on ${r.escalation.day}. The reason they gave: ${quoted(r.escalation.note, 170)}`,
    ],
    simple: (r) => (!r.escalation ? "It wasn't passed on. It came straight to us." : r.escalation.auto ? "The partner was too slow, so it came to us." : `${r.partner} couldn't fix it, so they asked us.`),
    short: (r) => (!r.escalation ? "It wasn't escalated." : r.escalation.auto ? "It was late, so it moved up automatically." : `${r.escalation.by} couldn't finish it at ${r.partner}.`),
    because: (r) => (r.escalation ? "That's from the escalation note at the top of the request." : "There's no partner on this request, and only partner requests get escalated."),
    vi: (r) => (!r.escalation ? "Yêu cầu này không được chuyển lên. Đây là khách trực tiếp của Ecomdy." : r.escalation.auto ? `Hệ thống tự chuyển lên vì ${r.partner} trả lời trễ.` : `${r.escalation.by} bên ${r.partner} đã chuyển lên cho mình với ghi chú: ${quoted(r.escalation.note, 170)}`),
  },

  // "should I send it back"
  sendBack: {
    ask: ["send|sending|pass|give back partner", "should|can|could send back", "return partner"],
    button: () => "Should I send this back to the partner?",
    say: [
      (r) => !r.partner ? "There's no partner on this one, so there's nobody to send it back to. It's ours." : `I'd keep it for now. If ${r.partner} gets it back too early, ${who(r)} starts waiting all over again. Do it only if you have something the partner can act on.`,
      (r) => !r.partner ? "You can't. This customer is ours directly." : `Only if the next step is something ${r.partner} can do on their own. If it is, write that step in the note, so it doesn't bounce back to you.`,
      (r) => !r.partner ? `No partner here. ${Who(r)} is Ecomdy's own customer.` : `Not yet, I think. Check our side first. If you find a fix that ${r.partner} can carry out, sending it back makes sense.`,
    ],
    simple: (r) => (r.partner ? "Keep it, unless the partner can fix it with what you tell them." : "You can't. There's no partner."),
    short: (r) => (r.partner ? "Not yet. Check our side first." : "No partner, so no."),
    because: (r) => (r.partner ? "Once you send it back, you can't see it any more, and the customer waits for someone new." : "This customer isn't linked to a partner company."),
    vi: (r) => (r.partner ? `Mình nghĩ bạn nên giữ lại. Chỉ gửi lại khi bạn có việc cụ thể mà ${r.partner} tự làm được.` : "Yêu cầu này không có đối tác nên không gửi lại cho ai được."),
  },

  // Appeals: "should I unblock them"
  decide: {
    ask: ["should|can unblock", "should|can keep block|blocked", "unblock", "approve|accept|reject|decide appeal", "what decide", "is proof|appeal enough|good|valid|real"],
    button: () => "Should I unblock this account?",
    say: [
      (r) => !r.appeal ? "This isn't an appeal, so there's no block to decide on." : r.appeal.decided ? "This appeal is already decided, so there's nothing left to choose." : `That has to be your call. The question is whether the proof answers the block reason: ${quoted(r.appeal.blockReason)} Open the file first. If it's not clear enough, ask for more info.`,
      (r) => !r.appeal ? "Nothing is waiting for an unblock in this request." : r.appeal.decided ? "Someone already made this decision." : `I can't open the proof, so I can't say. If it clearly answers the block reason, unblocking makes sense. If not, keep the block and tell ${who(r)} what's missing.`,
      (r) => !r.appeal ? "There's no appeal here, so no decision to make." : r.appeal.decided ? "It's decided already." : "I'd rather not decide that one for you. Compare the block reason with the proof. Any doubt? Ask for more info: that pauses the clock and isn't a decision.",
    ],
    simple: (r) => (r.appeal ? "Look at the proof. Does it answer why the account was blocked? If yes, unblock. If not, keep the block and say why." : "There's no appeal here."),
    short: (r) => (r.appeal ? "Your call. Check the proof against the block reason." : "There's no block to decide on."),
    because: (r) => (r.appeal ? "I only see the name of the file, not what's inside it. A decision like this needs a person who has read the proof." : "This page has no appeal card, and that's where a block would show."),
    vi: (r) => (r.appeal ? "Việc này bạn phải quyết định. Hãy mở bằng chứng và xem nó có trả lời được lý do bị khóa không. Nếu chưa rõ, bạn có thể hỏi thêm thông tin." : "Yêu cầu này không phải là khiếu nại nên không có gì để mở khóa."),
  },

  // "can I close this"
  close: {
    ask: ["can|should|may i|we close|solve", "ready close|solve", "mark solved", "close request|this|it"],
    button: () => "Can I solve this now?",
    say: [
      (r) => r.solved ? "It's solved already." : r.appeal ? "Appeals end with Unblock or Keep block, so there's no Solve here." : `I'd wait. Nothing in the chat says it's fixed for ${who(r)} yet. Solve it once they confirm, or once the real fix is in.`,
      (r) => r.solved ? "Already done. If the customer says it isn't fixed, it comes back." : r.appeal ? "Not with Solve. An appeal closes when you unblock the account or keep the block." : `Not yet, I think. ${Who(r)} still needs help with ${card(r).problem}.`,
      (r) => r.solved ? "Someone beat you to it. It's solved." : r.appeal ? "Decide the appeal, and that closes it." : "Too early for me. The problem is still open, and solving it now would only bring it back.",
    ],
    simple: (r) => (r.solved ? "It's already closed." : r.appeal ? "Decide the appeal. That closes it." : "Not yet. Wait until the customer says it works."),
    short: (r) => (r.solved ? "It's solved already." : "Not yet."),
    because: (r) => (r.solved ? "The status says Solved." : `The last thing ${who(r)} wrote was ${quoted(lastWords(r))} That doesn't sound fixed.`),
    vi: (r) => (r.solved ? "Yêu cầu này đã được giải quyết rồi." : `Mình nghĩ là chưa. ${WhoVi(r)} chưa xác nhận là đã ổn, nên bạn hãy đợi thêm.`),
  },

  // "what should I check first"
  check: {
    ask: ["what|where|how check|start|begin|look|investigate|verify", "check first|next", "next step|steps|action", "what next", "what do i|we do", "what should|can i|we do", "how fix|solve|resolve|handle|help|deal", "where start", "first step|thing", "todo", "lam gi", "kiem tra gi", "bat dau tu dau"],
    button: () => "What should I check first?",
    say: [
      (r) => r.solved ? `Nothing, unless ${who(r)} writes again. This one is solved.` : r.waiting ? `See if ${who(r)} has answered. We're waiting for them. Once they do, here's the first step. ${card(r).check}` : `${card(r).check} ${card(r).checkWhy}`,
      (r) => r.solved ? "You're all set here. It's solved, and the customer has the answer." : `I'd start here. ${card(r).check} ${card(r).checkWhy}`,
      (r) => r.solved ? "No checks needed. The request is closed." : `One thing first. ${card(r).check} Then tell ${who(r)} what you found, even if it's not the full answer.`,
    ],
    simple: (r) => (r.solved ? "Nothing to do. It's done." : card(r).checkSimple),
    short: (r) => (r.solved ? "Nothing. It's solved." : first(card(r).check)),
    because: (r) => (r.solved ? "The status is Solved, and nothing new has come in." : card(r).checkWhy),
    vi: (r) => (r.solved ? "Không cần kiểm tra gì thêm. Yêu cầu đã được giải quyết." : card(r).checkVi),
  },

  // "who can help"
  who: {
    ask: ["who can|could|should|would|might help|ask|check|fix|know|knows|tell|contact|solve", "who|whom ask|contact|call|talk|speak|knows|know|help|helps", "which team", "need help", "someone help", "escalate who", "hoi ai", "ai giup"],
    button: () => "Who can help with this?",
    say: [
      (r) => r.solved ? `It's solved, so you may not need anyone. ${r.mine ? "You handled it" : `${r.owner} handled it`}, if a question comes up.` : `${card(r).help}${r.escalation?.by ? ` For background, ask ${r.escalation.by} at ${r.partner}, who sent it to us.` : ""}`,
      (r) => r.solved ? `${r.mine ? "You were" : `${r.owner} was`} on this one. It's closed now.` : `Here's my first pick. ${card(r).help}`,
      (r) => r.solved ? "Nobody needed right now. It's done." : `${card(r).help} If that goes nowhere, ask your team leader who else to try.`,
    ],
    simple: (r) => (r.solved ? "Nobody. It's done." : `Ask ${card(r).team}.`),
    short: (r) => (r.solved ? "Nobody, it's solved." : `${Up(card(r).team)}.`),
    because: (r) => (r.solved ? "The request is closed." : "I'm going by the notes and by what kind of problem this is. The request doesn't list contacts, so treat it as a good place to start."),
    vi: (r) => (r.solved ? "Yêu cầu đã xong nên bạn không cần hỏi ai nữa." : `Bạn nên hỏi ${card(r).teamVi}.${r.escalation?.by ? ` Muốn biết thêm bối cảnh, hãy hỏi ${r.escalation.by} bên ${r.partner}.` : ""}`),
  },

  // "is this urgent"
  urgent: {
    ask: ["urgent|urgency", "priority|prioritise|prioritize", "important", "how bad|serious", "can|could wait", "do first|now", "rush|hurry|asap", "is late|overdue", "how late", "deadline", "when due", "worry", "gap khong", "khan cap"],
    button: () => "Is this urgent?",
    say: [
      (r) => r.solved ? "No. It's solved, so you can move on." : r.waiting ? `Not right now. We're waiting for ${who(r)}, and ${clock(r)}.`
        : r.urgency === "Urgent" ? `Yes. It's marked Urgent${clock(r) ? `, and ${clock(r)}` : ""}. I'd put this one near the top.`
        : r.late ? `It's marked ${r.urgency}, but ${clock(r)}. So yes, I'd send something today.` : `Not very. It's marked ${r.urgency}${clock(r) ? `, and ${clock(r)}` : ""}.`,
      (r) => r.solved ? "Not any more. It's done." : r.waiting ? `It can wait. The next move is ${whose(r)}.`
        : r.urgency === "Urgent" || r.late ? `I'd treat it that way. ${Clock(r)} Even a short update to ${who(r)} would help.` : `You have some time. ${Clock(r)}`,
      (r) => r.solved ? "Nope, this one's closed." : r.waiting ? `No, nothing to do until ${who(r)} answers.`
        : r.urgency === "Urgent" ? `Yes, I'd do it soon. The reason on the page is “${r.urgencyReason}”. ${Clock(r)}` : r.late ? `More than the label says. It's marked ${r.urgency}, but ${clock(r)}.` : `It's fine for now. It's marked ${r.urgency}. ${Clock(r)}`,
    ],
    simple: (r) => (r.solved || r.waiting ? "No. You can leave it for now." : r.urgency === "Urgent" || r.late ? `Yes. ${Clock(r)} Please answer ${who(r)} soon.` : "No. You still have time."),
    short: (r) => (r.solved || r.waiting ? "No, not now." : r.urgency === "Urgent" || r.late ? `Yes. ${Clock(r)}` : `No. ${Clock(r)}`),
    because: (r) => `Two things: the urgency on this page (${r.urgency}, “${r.urgencyReason}”) and the reply clock. ${Clock(r)}`,
    vi: (r) => (r.solved || r.waiting ? `Hiện tại thì không. ${ClockVi(r)}` : r.urgency === "Urgent" || r.late ? `Có. ${ClockVi(r)} Bạn nên trả lời ${whoVi(r)} sớm, dù chỉ là một cập nhật ngắn.` : `Chưa gấp. ${ClockVi(r)}`),
  },

  // "who owns it"
  owner: {
    ask: ["who own|owns|owner|assigned|responsible|handling|handles|handle|working|charge|has|doing", "whose request|this|job|is", "owner", "am i responsible|owner", "is mine|my", "ai phu trach"],
    button: () => "Who owns this?",
    say: [
      (r) => `${r.mine ? "You do" : `${r.owner} does`}. ${r.ownerReason} ${r.solved ? "It's solved, so there's nothing left to do." : Clock(r)}`,
      (r) => `It's ${r.mine ? "yours" : `with ${r.owner}`}. ${r.escalation?.by ? `${r.escalation.by} at ${r.partner} had it before it came to us.` : r.ownerReason}`,
      (r) => `${r.mine ? "That's you" : r.owner}. You can see it under Properties when you close this panel. ${r.solved ? "It's solved now." : Clock(r)}`,
    ],
    simple: (r) => (r.mine ? "You. It's your request." : `${r.owner}. It's their request.`),
    short: (r) => (r.mine ? "You do." : `${r.owner} does.`),
    because: (r) => `That's the owner on this page. ${r.ownerReason}`,
    vi: (r) => `${ownsVi(r)} yêu cầu này. ${ClockVi(r)}`,
  },

  // "what happened so far"
  soFar: {
    ask: ["what happened", "what been done|tried", "so far", "history|timeline", "catch up", "what going on", "status|update|latest|progress", "what they|partner|team|we try|tried|done", "chuyen gi", "den dau"],
    button: () => "What happened so far?",
    say: [
      (r) => `${Who(r)} wrote: ${quoted(firstMessage(r), 90)} ${steps(r)} ${now(r)}`,
      (r) => `It started with ${card(r).problem}. ${steps(r)} ${now(r)}`,
      (r) => `Quick version: ${who(r)} asked about ${card(r).problem}, and the chatbot couldn't fix it. ${steps(r)} ${now(r)}`,
    ],
    simple: (r) => `${Who(r)} asked for help with ${card(r).problem}. ${r.solved ? "It's fixed now." : r.waiting ? "We're waiting for their answer." : "It isn't fixed yet."}`,
    short: (r) => `${Who(r)} asked about ${card(r).problem}. ${now(r)}`,
    because: () => "I put that together from the chat, the notes and the status on this page. Scroll up in the chat if you want the exact words.",
    vi: (r) => `${WhoVi(r)} liên hệ về ${card(r).problemVi}. ${r.escalation ? (r.escalation.auto ? `${r.partner} trả lời trễ nên hệ thống chuyển lên cho mình. ` : `${r.escalation.by} bên ${r.partner} đã chuyển lên cho mình. `) : ""}${nowVi(r)}`,
  },

  // "summarise this request"
  summary: {
    ask: ["summary|summarise|summarize|summarised", "sum up", "recap|overview|tldr|gist", "what this|request about", "short version", "key points", "tom tat"],
    button: () => "Summarise this request",
    say: [
      (r) => `${Who(r)}${r.partner ? `, a ${r.partner} customer,` : ""} wrote in about ${card(r).problem}. ${r.solved ? "It's solved." : `${card(r).cause} ${now(r)}`}`,
      (r) => `In short: ${card(r).problem}. ${r.solved ? `${r.mine ? "You" : r.owner} handled it, and the request is closed.` : `The next step is this. ${card(r).check} ${now(r)}`}`,
      (r) => `This one is about ${card(r).problem}. The customer is ${r.name ?? "someone who left no name"}${r.partner ? `, from ${r.partner}` : ""}, and the status is ${r.status}. ${r.solved ? "Nothing left to do." : now(r)}`,
    ],
    simple: (r) => `${Who(r)} wrote in about ${card(r).problem}. ${r.solved ? "It's fixed." : r.waiting ? "We're waiting for their answer." : "They're waiting for us."}`,
    short: (r) => `${Up(card(r).problem)}. Status: ${r.status}.`,
    because: () => "I used the chatbot summary at the top, the notes and the current status.",
    vi: (r) => `${WhoVi(r)}${r.partner ? ` (khách của ${r.partner})` : ""} liên hệ về ${card(r).problemVi}. ${nowVi(r)}`,
  },

  // "who is this customer"
  customer: {
    ask: ["who customer", "customer details|info|email|account", "account id|number", "email address|customer", "which partner|company|product|account", "what account", "about customer", "khach nao"],
    button: () => "Who is this customer?",
    say: [
      (r) => `${r.name ?? "They didn't leave a name"}${r.partner ? `, a customer of ${r.partner}` : r.name ? ", one of our own customers" : ""}. ${details(r)}`,
      (r) => `Here's what I have. ${details(r)} ${r.partner ? `They came through ${r.partner}, and only know that brand.` : "They're with Ecomdy directly."}`,
      (r) => `${details(r)} That's all the request shows${r.name ? `. The name ${r.name} comes from the email` : ""}.`,
    ],
    simple: (r) => `${r.name ?? "Someone without a name"}. ${r.partner ? `They're a customer of ${r.partner}.` : "They're our own customer."}`,
    short: (r) => details(r),
    because: () => "It's from the Customer card on this page. Close this panel to see it.",
    vi: (r) => `${r.name ?? "Khách không để lại tên"}${r.partner ? `, khách của ${r.partner}` : ""}. ${r.email ? `Email: ${r.email}.` : "Khách không để lại email."}${r.accountId ? ` Mã tài khoản: ${r.accountId}.` : ""}`,
  },

  // "what did they say last"
  last: {
    ask: ["last message|thing", "what customer|they|he|she say|said|want|wants|write|wrote", "what customer|they|he|she say|said|write|wrote last", "latest message", "khach noi gi"],
    button: (r) => `What did ${who(r)} say last?`,
    say: [
      (r) => `${Who(r)} last wrote: ${quoted(lastWords(r), 200)} ${afterCustomer(r)}`,
      (r) => `Their last message was ${quoted(lastWords(r), 200)} ${afterCustomer(r)}`,
      (r) => `${quoted(lastWords(r), 200)} That's the last thing ${who(r)} wrote. ${afterCustomer(r)}`,
    ],
    simple: (r) => (r.solved ? "They say it's fixed." : `They still need help with ${card(r).problem}.`),
    short: (r) => quoted(lastWords(r), 200),
    because: () => "That's copied from the chat, word for word.",
    vi: (r) => `Tin nhắn gần nhất của ${whoVi(r)} là: ${quoted(lastWords(r), 200)}`,
  },

  // "why is this stuck"
  why: {
    ask: ["why stuck|slow|pending|late|happen|happened|happening|broken|failed|blocked|waiting|missing|long|wrong|working|open|stopped", "why is|was this|it|that", "why did|does|do|was|are|isnt|doesnt|hasnt|cant|cannot", "what wrong|problem|issue|cause|reason|causing|causes|caused", "what is stuck|blocking|holding", "how did happen", "reason", "whose fault", "stuck", "tai sao", "vi sao"],
    button: (r) => (r.appeal ? "Why was the account blocked?" : r.solved ? "What was the problem?" : "Why did this happen?"),
    say: [
      (r) => r.solved ? `It isn't stuck any more. It was about ${card(r).problem}, and it's solved now.` : `${r.waiting ? `Right now we're waiting for ${who(r)} to answer. ` : ""}${card(r).cause} ${card(r).proof}`,
      (r) => r.solved ? `This one is closed. It was about ${card(r).problem}.` : `Here's my best read. ${card(r).cause} ${card(r).proof}`,
      (r) => r.solved ? `Good news, it's fixed. It was about ${card(r).problem}.` : `${card(r).cause} ${card(r).proof} I can't check that from here, so confirm it before you tell ${who(r)}.`,
    ],
    simple: (r) => (r.solved ? "There was a problem, and it's fixed." : card(r).simple),
    short: (r) => (r.solved ? "It's solved now." : first(card(r).cause)),
    because: (r) => {
      const n = r.notes.at(-1);
      return n ? `I'm going by ${n.by === r.me ? "your" : `${n.by}'s`} note: ${quoted(n.text, 150)} That's the best clue in this request.`
        : `I'm going by the chat. ${Who(r)} wrote ${quoted(lastWords(r), 120)} There are no notes yet, so treat it as a good guess.`;
    },
    vi: (r) => (r.solved ? `Yêu cầu này đã được giải quyết. Vấn đề là ${card(r).problemVi}.` : card(r).causeVi),
  },

  // Prices, amounts and other policies: never invented.
  price: {
    ask: ["price|prices|pricing|cost|costs|fee|fees|discount|expensive|cheap", "how much", "amount", "policy|policies|rules|sla|terms|contract", "allowed", "bao nhieu tien"],
    button: () => "How much is it about?",
    say: [
      (r) => `I don't know. There's no price, amount or policy written in this request, and I'd rather not guess. ${Up(card(r).team)} may be able to tell you.`,
      (r) => `That isn't in the chat or the notes, so I can't say. I'd ask ${card(r).team}.`,
      () => "I can't answer that one. The real eDev would know our products. This demo only knows what's in the request.",
    ],
    simple: () => "I don't know. It isn't written here.",
    short: () => "I don't know that one.",
    because: () => "I looked through the chat and the notes, and there's no number or rule in them that answers this.",
    vi: (r) => `Mình không biết. Trong yêu cầu không ghi giá, số tiền hay chính sách nào, nên mình không đoán. Bạn hãy hỏi ${card(r).teamVi}.`,
  },

  // "can you send it for me"
  act: {
    ask: ["can|could|please you send|solve|escalate|assign|refund|unblock|call|fix|close|contact|email|ask|check", "do it for me", "send it for me"],
    button: () => "Can you do it for me?",
    say: [
      (r) => `I can't press any buttons here, so that part is yours. What I can do is write a message for ${who(r)}.`,
      () => "Not from this panel. I only read the request and suggest things. You stay in charge of what gets sent.",
      () => "I wish! I can only read and suggest. The buttons on the page do the rest.",
    ],
    simple: () => "I can't do it. I can only help you write it.",
    short: () => "I can't, but I can help you write it.",
    because: () => "It's safer that way. Nothing goes to a customer until a person has read it.",
    vi: (r) => `Mình không bấm nút thay bạn được, nhưng mình có thể viết sẵn tin nhắn cho ${whoVi(r)}.`,
  },
} satisfies Record<string, Topic>;

export type TopicId = keyof typeof TOPICS;
/** The same list, read as Topic (so `message` can be missing). */
const topics: Record<TopicId, Topic> = TOPICS;

// ---------- 2. WORDS eDev can explain ----------
// `find`: how the word can be typed. `say`: 3 ways to explain it; the third is a picture, also used for "simpler".
// `here`: one extra sentence for a request, by its number.

interface Word { find: string[]; name: string; say: [string, string, string]; vi: string; here?: Record<string, string> }

const WORDS: Word[] = [
  { find: ["authorised", "authorized", "authorise", "authorize", "authorisation", "authorization"], name: "Authorised",
    say: [
      "“Authorised” means the bank said yes to the payment. The money is set aside, but it hasn't moved yet.",
      "It's the bank's OK. The money is reserved for the payment, but it hasn't been sent.",
      "Think of a hotel holding money on your card. It's reserved, not spent.",
    ],
    vi: "“Authorised” nghĩa là ngân hàng đã duyệt thanh toán. Tiền được giữ lại nhưng chưa chuyển đi.",
    here: { "c-25": "Khoa's payment got this far and then stopped." } },
  { find: ["settled", "settle", "settlement"], name: "Settled",
    say: [
      "“Settled” means the money has really moved from the customer's bank to the business. It's the last step of a payment.",
      "It's when a payment is finished. Before that, the bank has only promised the money.",
      "If “authorised” is a promise to pay, “settled” is the money in your hand.",
    ],
    vi: "“Settled” nghĩa là tiền đã thực sự chuyển từ ngân hàng của khách sang bên nhận. Đây là bước cuối của một thanh toán.",
    here: { "c-25": "Khoa's payment never got to this step.", "c-2": "Both of An's charges did, so An really paid twice." } },
  { find: ["pending"], name: "Pending",
    say: [
      "“Pending” means started but not finished. The payment hasn't failed, and it isn't done either.",
      "It's the in-between state. The payment is on its way, and nobody has said a final yes or no.",
      "Like a parcel that says “in transit”. It left, and it hasn't arrived.",
    ],
    vi: "“Pending” nghĩa là đang chờ xử lý. Thanh toán đã bắt đầu nhưng chưa hoàn tất.",
    here: { "c-25": "Khoa's top-up has been like this for more than a day." } },
  { find: ["escalated", "escalate", "escalation"], name: "Escalated",
    say: [
      "“Escalated” means a partner passed the request up to Ecomdy, because they couldn't solve it or it was late.",
      "It's when a partner hands a request to us. From then on we answer the customer, and the partner can read along.",
      "Like a shop assistant calling the manager. Same customer, someone new takes over.",
    ],
    vi: "“Escalated” nghĩa là đối tác đã chuyển yêu cầu lên Ecomdy vì họ không xử lý được hoặc đã trễ." },
  { find: ["tax number", "tax id", "tax code", "vat number", "vat"], name: "Tax number",
    say: [
      "A tax number is the ID a company gets from the tax office. Companies often want it on an invoice, so their accounts are in order.",
      "It's how the tax office knows a company. Accountants often ask for it on invoices.",
      "Like an ID card number, but for a company.",
    ],
    vi: "Mã số thuế là mã mà cơ quan thuế cấp cho một công ty. Kế toán thường cần mã này trên hóa đơn.",
    here: { "c-12": "Nam's invoice doesn't show one, and that's the whole request." } },
  { find: ["payment provider", "provider"], name: "Payment provider",
    say: [
      "The payment provider is the company that moves the money between the customer's bank and the business.",
      "It's the service in the middle of a card payment. It asks the bank, then passes the money on.",
      "Think of a courier, but for money. It picks it up at the bank and drops it off at the business.",
    ],
    vi: "Nhà cung cấp thanh toán là công ty đứng giữa, chuyển tiền từ ngân hàng của khách sang bên nhận.",
    here: { "c-25": "They may be able to say why Khoa's payment stopped." } },
  { find: ["payment reference", "reference"], name: "Payment reference",
    say: [
      "A payment reference is the short text you add to a bank transfer, so the other side knows who it's from.",
      "It's a label on a transfer. Without it, someone has to work out whose money it is.",
      "Like writing your name on an envelope before you drop it off.",
    ],
    vi: "Mã tham chiếu là nội dung ghi kèm khi chuyển khoản, để bên nhận biết tiền của ai." },
  { find: ["reissue", "reissued", "reissuing"], name: "Reissue",
    say: [
      "“Reissue” means making an invoice again with the right details, to replace the old one.",
      "It's a corrected copy. A new invoice takes the place of the old one.",
      "Like getting a new boarding pass when your name was spelled wrong.",
    ],
    vi: "“Reissue” nghĩa là xuất lại hóa đơn với thông tin đúng để thay cho bản cũ." },
  { find: ["chargeback", "chargebacks"], name: "Chargeback",
    say: [
      "A chargeback is when a customer asks their bank, not us, to take a card payment back.",
      "It's a refund through the bank. The customer disputes the payment, and the bank pulls the money back.",
      "Like asking the bank to undo a payment, instead of asking the shop.",
    ],
    vi: "Chargeback là khi khách nhờ ngân hàng của họ lấy lại một khoản thanh toán bằng thẻ, thay vì yêu cầu bên bán hoàn tiền." },
  { find: ["double charge", "charged twice"], name: "Charged twice",
    say: [
      "It means the bank took the money two times for one thing. Sometimes the second one is only a hold and goes away.",
      "Two payments for one purchase. Check if both really went through, because one can be a temporary hold.",
      "Like a cashier scanning the same item twice.",
    ],
    vi: "Nghĩa là khách bị trừ tiền hai lần cho cùng một khoản. Đôi khi lần thứ hai chỉ là khoản tạm giữ." },
  { find: ["temporary hold", "hold"], name: "Hold",
    say: [
      "A hold is money the bank sets aside but hasn't taken. It either becomes a real charge or goes back.",
      "The bank keeps some money to one side for a payment. It isn't gone yet.",
      "Like putting a coat aside in a shop. You haven't bought it yet.",
    ],
    vi: "“Hold” là khoản tiền ngân hàng tạm giữ, chưa thực sự trừ. Sau đó nó sẽ được trừ thật hoặc trả lại." },
  { find: ["pixel"], name: "Pixel",
    say: [
      "A pixel is a bit of code on a website that tells the ad platform what visitors do, like viewing a page or buying.",
      "It's how the ads know if someone bought something. No signal from the pixel means no purchase shows up.",
      "Like a door counter in a shop, but for a website.",
    ],
    vi: "Pixel là đoạn mã nhỏ trên website, giúp nền tảng quảng cáo biết khách truy cập đã làm gì, ví dụ mua hàng.",
    here: { "c-20": "My's pixel still counts page views, just not purchases." } },
  { find: ["purchase event", "event"], name: "Purchase event",
    say: [
      "The purchase event is the signal the pixel sends when someone buys. It normally fires on the order-confirmation page.",
      "It's the message that says “someone just bought”. If it isn't sent, the sale isn't counted.",
      "Like the beep at a checkout. No beep, no sale on record.",
    ],
    vi: "Purchase event là tín hiệu pixel gửi đi khi có người mua hàng, thường ở trang xác nhận đơn." },
  { find: ["suspended", "suspension", "suspend"], name: "Suspended",
    say: [
      "“Suspended” means TikTok has switched the ad account off for now. Ads don't run until TikTok lifts it.",
      "The account still exists, but it can't be used. TikTok decides when it comes back.",
      "Like a frozen bank card. It's yours, but it doesn't work.",
    ],
    vi: "“Suspended” nghĩa là TikTok đã tạm ngừng tài khoản quảng cáo. Quảng cáo không chạy cho đến khi TikTok mở lại." },
  { find: ["appeal", "appeals"], name: "Appeal",
    say: [
      "An appeal is when a customer asks us to look at a block again. They say why it's wrong and add proof.",
      "It's a second look at a block. We read their side, then unblock the account or keep the block.",
      "Like asking the referee to watch the replay.",
    ],
    vi: "Appeal là khi khách yêu cầu xem lại việc tài khoản bị khóa, kèm lý do và bằng chứng." },
  { find: ["blocked", "block"], name: "Blocked",
    say: [
      "“Blocked” means the customer can't use their account until someone unblocks it. They can appeal and say why it's wrong.",
      "The account is locked. The side that placed the block decides if it opens again.",
      "Like a locked door. The customer can knock, which is the appeal.",
    ],
    vi: "“Blocked” nghĩa là tài khoản bị khóa, khách không dùng được cho đến khi có người mở lại." },
  { find: ["email verified", "verified"], name: "Verified",
    say: [
      "“Verified” next to an email means it matches an account we know. It doesn't prove who is typing.",
      "It means we found an account with that email, so you can look the customer up.",
      "Like a name that's on the guest list. It's there, but nobody has checked their ID.",
    ],
    vi: "“Verified” nghĩa là email này khớp với một tài khoản trong hệ thống." },
  { find: ["not found"], name: "Not found",
    say: [
      "“Not found” means no account uses that email. The customer may have signed up with another address.",
      "We looked for an account with that email and there isn't one. Ask which email they signed up with.",
      "Like a name that isn't on the guest list. It might just be spelled differently.",
    ],
    vi: "“Not found” nghĩa là không có tài khoản nào dùng email này. Có thể khách đã đăng ký bằng email khác." },
  { find: ["top up", "topup", "top ups"], name: "Top-up",
    say: [
      "A top-up is money a customer adds to their balance, so they can spend it on ads.",
      "It's paying in before you spend. The money goes into the balance first.",
      "Like adding credit to a prepaid phone.",
    ],
    vi: "Top-up là khi khách nạp tiền vào số dư để dùng cho quảng cáo." },
  { find: ["unused balance", "balance"], name: "Balance",
    say: [
      "The balance is the money a customer has paid in and not spent yet.",
      "It's what's left in their account. Top-ups raise it, and spending lowers it.",
      "Like the money left on a prepaid card.",
    ],
    vi: "Số dư là số tiền khách đã nạp mà chưa dùng." },
  { find: ["working day", "working days", "business day"], name: "Working day",
    say: [
      "A working day is Monday to Friday, during office hours. Weekends don't count.",
      "Only office days count. So “1 working day” from Friday afternoon can mean Monday.",
      "Like school days. The weekend doesn't count.",
    ],
    vi: "Ngày làm việc là từ thứ Hai đến thứ Sáu, trong giờ hành chính. Cuối tuần không tính." },
  { find: ["in review", "under review"], name: "In review",
    say: [
      "“In review” means TikTok is still checking the account. Ads can't run until that's done.",
      "TikTok is looking at it and hasn't said yes or no yet.",
      "Like waiting at the passport desk. You're not refused, just not through yet.",
    ],
    vi: "“In review” nghĩa là TikTok vẫn đang xét duyệt tài khoản. Quảng cáo chưa chạy được cho đến khi xong." },
  { find: ["waiting for customer", "paused"], name: "Waiting for customer",
    say: [
      "It means we asked the customer something, and the next move is theirs. The reply clock is paused until they answer.",
      "It's the customer's turn. Nothing gets late while we wait.",
      "Like a chess clock. It's their move, so our side isn't ticking.",
    ],
    vi: "Nghĩa là mình đã hỏi khách và đang chờ họ trả lời. Thời hạn phản hồi được tạm dừng." },
  { find: ["in progress"], name: "In progress",
    say: [
      "“In progress” means someone on the team has replied in the chat and is working on it.",
      "A person has started. It isn't finished, but the customer has heard from us.",
      "Like a pan on the stove. Someone's cooking, it's just not ready.",
    ],
    vi: "“In progress” nghĩa là đã có người trả lời khách và đang xử lý." },
];

// ---------- 3. CARDS: the facts of each request ----------
// Only facts from the sample data. A guess says "probably". Keep `cause` + `proof` under 50 words.
// [Minh has|You've] shows the second part when that person is the one signed in.

interface Card {
  /** Fits after "wrote in about": "a double charge on one top-up". */
  problem: string; problemVi: string;
  /** Is it about a payment? */
  money?: boolean;
  /** The most likely cause, then what points to it. */
  cause: string; proof: string; simple: string; causeVi: string;
  /** The first thing to check, and why. */
  check: string; checkWhy: string; checkSimple: string; checkVi: string;
  /** The middle of a message to the customer (see `message` above). */
  message: string; messageVi: string;
  /** Who can help: a short name, and a sentence. */
  team: string; teamVi: string; help: string;
  /** Who can check the payment provider's side, if that isn't `team`. */
  payTeam?: string;
  /** Extra line for the refund topic. */
  refund?: string;
}

const CARDS: Record<string, Card> = {
  // #c-25 and #c-12 also have their own answers in DEMO below.
  "c-25": {
    problem: "a card top-up that's stuck on pending", problemVi: "khoản nạp tiền bằng thẻ bị kẹt ở trạng thái chờ", money: true,
    cause: "The payment was approved but never finished.", proof: "Tuan's note says it's authorised but not settled.",
    simple: "The bank said yes, but the money hasn't moved yet.", causeVi: "Ngân hàng đã duyệt thanh toán nhưng tiền chưa được chuyển.",
    check: "Ask the payment provider why the payment never settled.", checkWhy: "Nova Growth has already checked their side and found nothing.",
    checkSimple: "Ask the payment provider what happened to the payment.", checkVi: "Hãy hỏi nhà cung cấp thanh toán vì sao khoản này chưa hoàn tất.",
    message: "Your bank approved the payment, but it hasn't finished going through. I'm checking why with the payment provider, and I'll update you here.",
    messageVi: "Ngân hàng đã duyệt thanh toán nhưng giao dịch chưa hoàn tất. Mình đang kiểm tra với nhà cung cấp thanh toán và sẽ báo bạn ở đây.",
    team: "the payment provider", teamVi: "nhà cung cấp thanh toán", help: "The payment provider should be able to see why the payment stopped.",
  },
  "c-12": {
    problem: "an invoice that doesn't show their tax number", problemVi: "hóa đơn không có mã số thuế",
    cause: "The tax number is probably missing from Nam's company details.", proof: "Invoices copy those details, so a gap there is a gap on the invoice.",
    simple: "The invoice copies Nam's company details. The tax number probably isn't there.", causeVi: "Có lẽ thông tin công ty của Nam chưa có mã số thuế.",
    check: "Look at Nam's company details and see if a tax number is saved.", checkWhy: "The invoice takes its details from there.",
    checkSimple: "Is the tax number in Nam's account? Look there first.", checkVi: "Hãy xem trong thông tin công ty của Nam đã có mã số thuế chưa.",
    message: "Invoices use the company details on your account. Could you check that your tax number is in Billing → Company details?",
    messageVi: "Hóa đơn lấy thông tin công ty từ tài khoản của bạn. Bạn kiểm tra giúp mình mã số thuế đã có trong Billing → Company details chưa nhé?",
    team: "Ecomdy billing", teamVi: "bộ phận thanh toán của Ecomdy", help: "Ecomdy billing, if the invoice has to be made again.",
  },
  "c-2": {
    problem: "a double charge on one top-up", problemVi: "việc bị trừ tiền hai lần cho một khoản nạp", money: true,
    cause: "An really was charged twice. It isn't a temporary hold.", proof: "Hoa's note says both charges settled, so the money left An's card both times. Brightway can't refund it from their side.",
    simple: "The bank took An's money two times for one top-up. Brightway can see it, but can't give it back.",
    causeVi: "An thực sự bị trừ tiền hai lần, không phải khoản tạm giữ. Ghi chú của Hoa cho biết cả hai khoản đều đã hoàn tất, và Brightway không tự hoàn tiền được.",
    check: "Ask Ecomdy billing to look at both charges and confirm which one is the extra.", checkWhy: "Hoa's note says billing has to refund one, so they're the next stop.",
    checkSimple: "Show billing the two charges and ask which one is extra.", checkVi: "Hãy nhờ bộ phận thanh toán của Ecomdy xem cả hai khoản và xác nhận khoản nào bị trừ thừa.",
    message: "I can see both charges for the same top-up. Our billing team is looking at the second one, and I'll update you here as soon as I hear back.",
    messageVi: "Mình thấy cả hai lần trừ tiền cho cùng một khoản nạp. Bộ phận thanh toán đang kiểm tra khoản thứ hai, và mình sẽ báo bạn ở đây ngay khi có kết quả.",
    team: "Ecomdy billing", teamVi: "bộ phận thanh toán của Ecomdy", help: "Ecomdy billing. Hoa's note says they're the ones who can refund a charge.",
    refund: "It matters here: Hoa's note says billing has to refund one of An's two charges.",
  },
  "c-15": {
    problem: "ads that stopped after a card payment", problemVi: "quảng cáo bị dừng sau khi thanh toán bằng thẻ", money: true,
    cause: "The check on Quan's payment probably hasn't finished, so the ads are still paused.", proof: "The chatbot said that takes about an hour, and Quan had already waited 3. Brightway can't see the check from their side.",
    simple: "The ads are waiting for a payment check. It should have been done by now.",
    causeVi: "Có lẽ việc kiểm tra thanh toán của Quan chưa xong nên quảng cáo vẫn dừng. Thường chỉ mất khoảng một giờ, nhưng Quan đã chờ 3 giờ.",
    check: "Ask Ecomdy's payments team if the check on Quan's card payment has finished.", checkWhy: "The payment itself went through, so the check is the one step nobody has seen yet.",
    checkSimple: "Ask the payments team: is the check done?", checkVi: "Hãy hỏi đội thanh toán của Ecomdy xem việc kiểm tra khoản thanh toán của Quan đã xong chưa.",
    message: "Your card payment went through, but your ads are still paused, and that's taking longer than it should. I'm checking it with our payments team, and I'll update you here as soon as I hear back.",
    messageVi: "Thanh toán của bạn đã thành công nhưng quảng cáo vẫn đang dừng, và việc này lâu hơn bình thường. Mình đang kiểm tra với đội thanh toán và sẽ báo bạn ở đây ngay khi có tin.",
    team: "Ecomdy's payments team", teamVi: "đội thanh toán của Ecomdy", help: "Ecomdy's payments team. The escalation note asks for them by name.",
  },
  "c-29": {
    problem: "ads that stopped right after a top-up", problemVi: "quảng cáo bị dừng ngay sau khi nạp tiền", money: true,
    cause: "The new top-up is probably still being checked, so the ads are on pause.", proof: "The chatbot said that takes a few minutes. Vinh has waited over an hour, so something may be holding it up.",
    simple: "New money gets checked first. Vinh's check seems to be stuck.",
    causeVi: "Có lẽ khoản nạp mới vẫn đang được kiểm tra nên quảng cáo tạm dừng. Thường chỉ mất vài phút, nhưng Vinh đã chờ hơn một giờ.",
    check: "See if Vinh's top-up has cleared, then see if the ads are still off.", checkWhy: "If the money is in and the ads are still off, the top-up isn't the problem and you can look at the ad account.",
    checkSimple: "Is the money in? Then are the ads on?", checkVi: "Hãy xem khoản nạp của Vinh đã vào chưa, rồi xem quảng cáo có còn dừng không.",
    message: "Your ads should have started again by now, so I'm checking the top-up and your ad account. I'll update you here as soon as I find the cause.",
    messageVi: "Đáng lẽ quảng cáo của bạn đã chạy lại rồi, nên mình đang kiểm tra khoản nạp và tài khoản quảng cáo. Mình sẽ báo bạn ở đây ngay khi tìm ra nguyên nhân.",
    team: "Ecomdy's payments team", teamVi: "đội thanh toán của Ecomdy", help: "Ecomdy's payments team. They can say if the top-up has cleared.",
  },
  "c-19": {
    problem: "getting their unused balance back", problemVi: "việc hoàn lại số dư chưa dùng", money: true,
    cause: "Quoc paid by bank transfer, so the usual refund to a card doesn't work.", proof: "[Minh has offered a refund to a bank account instead, and is preparing it.|You've offered a refund to a bank account instead, and you're preparing it.]",
    simple: "Quoc didn't pay by card, so the money has to go to a bank account.",
    causeVi: "Quoc thanh toán bằng chuyển khoản nên không thể hoàn về thẻ như bình thường. [Minh|Bạn] đã đề nghị hoàn về tài khoản ngân hàng và đang chuẩn bị.",
    check: "[Ask Minh how far the bank refund is.|See how far the bank refund is.] Quoc was told to expect the steps the same day.", checkWhy: "That's the open promise in this chat.",
    checkSimple: "Is the bank refund ready? Do we have Quoc's bank details?", checkVi: "Hãy xem việc hoàn tiền qua ngân hàng đến đâu rồi và còn thiếu thông tin ngân hàng nào không.",
    message: "We can refund your balance to a bank account instead of a card. I'm confirming the steps now, and I'll send them to you here.",
    messageVi: "Bên mình có thể hoàn số dư về tài khoản ngân hàng thay vì thẻ. Mình đang xác nhận các bước và sẽ gửi cho bạn ở đây.",
    team: "Ecomdy billing", teamVi: "bộ phận thanh toán của Ecomdy", help: "[Minh. Linh's reassign note says Minh handles bank refunds.|You, by the look of it. The reassign note says you handle bank refunds.] After that, Ecomdy billing.",
    refund: "The chatbot told Quoc 5–10 working days for card refunds. Check that with them before you repeat it.",
  },
  "c-30": {
    problem: "being charged twice for one invoice", problemVi: "việc bị trừ tiền hai lần cho một hóa đơn", money: true,
    cause: "Both charges went through, so it isn't a temporary hold.", proof: "Thu checked the billing history. [Minh sees both charges too, and has asked the payment provider about them.|You can see both charges too, and you told Thu you're asking the payment provider.]",
    simple: "Thu paid one invoice two times. The payment provider is being asked why.",
    causeVi: "Cả hai khoản đều đã bị trừ thật, không phải khoản tạm giữ. [Minh|Bạn] cũng thấy cả hai và đang hỏi nhà cung cấp thanh toán.",
    check: "Find out what the payment provider said about the second charge.", checkWhy: "We know both went through. What's missing is why, and that question is already with them.",
    checkSimple: "Has the payment provider answered yet?", checkVi: "Hãy xem nhà cung cấp thanh toán đã trả lời gì về khoản trừ thứ hai chưa.",
    message: "I can see both charges for the same invoice. We're checking the second one with the payment provider, and I'll update you here as soon as they answer.",
    messageVi: "Mình thấy cả hai lần trừ tiền cho cùng một hóa đơn. Bên mình đang kiểm tra khoản thứ hai với nhà cung cấp thanh toán và sẽ báo bạn ở đây ngay khi có trả lời.",
    team: "the payment provider", teamVi: "nhà cung cấp thanh toán", help: "The payment provider for the reason, and Ecomdy billing for the money itself.", payTeam: "Ecomdy's payments team",
    refund: "Thu was charged twice, so they may well ask. I'd find out before you reply.",
  },
  "c-27": {
    problem: "a bank transfer that isn't in their balance", problemVi: "khoản chuyển khoản chưa vào số dư", money: true,
    cause: "Either the transfer is still with the bank, or it arrived and wasn't matched to Nhi's balance.", proof: "Nhi added the right reference, so that isn't it. Nova Growth can't see the bank side, so they can't tell which one.",
    simple: "The money left Nhi's bank, but we don't know where it is now.",
    causeVi: "Có thể tiền vẫn ở ngân hàng, hoặc đã đến nhưng chưa được ghép vào số dư của Nhi. Nhi đã ghi đúng mã tham chiếu nên không phải lỗi đó.",
    check: "Ask Ecomdy's payments team if a transfer with Nhi's reference has arrived.", checkWhy: "If it's here, it needs matching. If not, it's still with the bank.",
    checkSimple: "Did the money arrive? Ask the payments team.", checkVi: "Hãy hỏi đội thanh toán của Ecomdy xem đã nhận được khoản chuyển có mã tham chiếu của Nhi chưa.",
    message: "You added the right payment reference, so I'm checking with our payments team whether the transfer has arrived. I'll update you here as soon as I know.",
    messageVi: "Bạn đã ghi đúng mã tham chiếu, nên mình đang kiểm tra với đội thanh toán xem tiền đã đến chưa. Mình sẽ báo bạn ở đây ngay khi biết.",
    team: "Ecomdy's payments team", teamVi: "đội thanh toán của Ecomdy", help: "Ecomdy's payments team. The escalation note asks them to check the bank side.",
  },
  "c-23": {
    problem: "an ad account that TikTok suspended without a reason", problemVi: "tài khoản quảng cáo bị TikTok tạm ngừng mà không có lý do",
    cause: "TikTok suspended the account, and nobody here knows the reason yet.", proof: "Duc got no email about it. Mai's note says Brightway has no TikTok contact, so they need us to ask.",
    simple: "TikTok switched the account off and didn't say why. We have to ask them.",
    causeVi: "TikTok đã tạm ngừng tài khoản và chưa ai biết lý do. Duc không nhận được email, và Brightway không có người liên hệ ở TikTok nên cần mình hỏi giúp.",
    check: "Ask TikTok why account AC-10577 was suspended.", checkWhy: "Everything else depends on the reason, and TikTok is the one who has it.",
    checkSimple: "Ask TikTok why. We can't do much before that.", checkVi: "Hãy hỏi TikTok vì sao tài khoản AC-10577 bị tạm ngừng.",
    message: "The suspension came from TikTok, and they didn't show a reason. I'm asking them for it, and I'll update you here as soon as they reply.",
    messageVi: "Việc tạm ngừng là từ phía TikTok và họ không nêu lý do. Mình đang hỏi họ và sẽ báo bạn ở đây ngay khi có trả lời.",
    team: "our TikTok rep", teamVi: "người liên hệ của mình ở TikTok", help: "Our TikTok rep. Mai's note says Ecomdy can ask TikTok directly.",
  },
  "c-3": {
    problem: "an ad account that's stuck in review", problemVi: "tài khoản quảng cáo bị kẹt ở bước xét duyệt",
    cause: "TikTok hasn't finished reviewing the new ad account.", proof: "[Linh has already asked our TikTok rep to speed it up, and promised Binh an update.|You've already asked our TikTok rep to speed it up, and promised Binh an update.]",
    simple: "TikTok is still checking the account. We've asked them to hurry.",
    causeVi: "TikTok chưa duyệt xong tài khoản mới. [Linh|Bạn] đã nhờ người liên hệ ở TikTok đẩy nhanh và hứa sẽ cập nhật cho Binh.",
    check: "Ask our TikTok rep if there's any news on the review.", checkWhy: "The review is on TikTok's side, and Binh was told to expect an update.",
    checkSimple: "Any news from TikTok? Ask, then tell Binh.", checkVi: "Hãy hỏi người liên hệ ở TikTok xem việc xét duyệt có tin gì mới không.",
    message: "I've asked TikTok to speed up the review of your ad account, and I'm checking for news now. I'll update you here as soon as I hear back.",
    messageVi: "Mình đã nhờ TikTok đẩy nhanh việc xét duyệt tài khoản của bạn và đang hỏi xem có tin mới không. Mình sẽ báo bạn ở đây ngay khi có trả lời.",
    team: "our TikTok rep", teamVi: "người liên hệ của mình ở TikTok", help: "Our TikTok rep. [Linh has|You've] already been in touch with them about this.",
  },
  "c-24": {
    problem: "past invoices with their old company name", problemVi: "các hóa đơn cũ vẫn ghi tên công ty cũ",
    cause: "Last month's invoices are locked for Nova Growth, so Vy can't change the name on them.", proof: "New invoices are already right. Vy's note says reissuing old ones needs billing access they don't have.",
    simple: "New invoices are fine. The old ones have to be made again, and Nova Growth can't do that.",
    causeVi: "Hóa đơn tháng trước đã bị khóa với Nova Growth nên Vy không sửa tên được. Hóa đơn mới thì đã đúng.",
    check: "Ask Ecomdy billing if last month's invoices can be reissued with the new name.", checkWhy: "It's the only part left. Vy has already fixed the name for new invoices.",
    checkSimple: "Can billing make last month's invoices again? Ask them.", checkVi: "Hãy hỏi bộ phận thanh toán của Ecomdy xem có xuất lại được hóa đơn tháng trước với tên mới không.",
    message: "Your new invoices will show the right company name. For last month's, I'm asking our billing team if they can be reissued, and I'll update you here.",
    messageVi: "Hóa đơn mới của bạn sẽ ghi đúng tên công ty. Với hóa đơn tháng trước, mình đang hỏi bộ phận thanh toán xem có xuất lại được không và sẽ báo bạn ở đây.",
    team: "Ecomdy billing", teamVi: "bộ phận thanh toán của Ecomdy", help: "Ecomdy billing. Reissuing old invoices needs access Nova Growth doesn't have.",
  },
  "c-26": {
    problem: "an error when downloading an invoice", problemVi: "lỗi khi tải hóa đơn",
    cause: "The problem is probably the invoice download itself, not Hanh's computer.", proof: "Hanh tried again on a computer and got the same error. The chat doesn't say what the error is.",
    simple: "It fails everywhere for Hanh, so it's probably on our side.",
    causeVi: "Có lẽ lỗi nằm ở phần tải hóa đơn chứ không phải máy của Hanh, vì Hanh thử lại trên máy tính vẫn bị lỗi đó.",
    check: "Try to open last month's invoice for AC-10583 yourself.", checkWhy: "If it fails for you too, the invoice is the problem and billing can take a look.",
    checkSimple: "Try it yourself. Do you get the error too?", checkVi: "Bạn hãy thử mở hóa đơn tháng trước của AC-10583 xem có bị lỗi giống vậy không.",
    message: "You got the same error on your computer, so I'm checking the invoice from our side. Could you send me the exact words of the error you see?",
    messageVi: "Vì trên máy tính của bạn cũng bị lỗi nên mình đang kiểm tra hóa đơn từ phía bên mình. Bạn gửi giúp mình nội dung lỗi bạn thấy nhé?",
    team: "Ecomdy billing", teamVi: "bộ phận thanh toán của Ecomdy", help: "Ecomdy billing, if the invoice fails for you too.",
  },
  "c-31": {
    problem: "exporting a campaign report", problemVi: "cách xuất báo cáo chiến dịch",
    cause: "Bao only sees Share, not Download, so they can't save the report as a file.", proof: "The chatbot's steps expect a Download button. The chat doesn't say why Bao's screen is different.",
    simple: "The Download button isn't there for Bao. We don't know why yet.",
    causeVi: "Bao chỉ thấy nút Share, không thấy Download, nên không lưu được báo cáo. Trong chat chưa rõ vì sao màn hình của Bao lại khác.",
    check: "Open a campaign report and see if Download shows for you.", checkWhy: "If you see it and Bao doesn't, it may be their access. If you don't either, the chatbot's steps may be out of date.",
    checkSimple: "Look at a report yourself. Is Download there?", checkVi: "Bạn hãy mở một báo cáo chiến dịch xem có thấy nút Download không.",
    message: "I'm checking why you only see Share and not Download. Which campaign report do you have open?",
    messageVi: "Mình đang kiểm tra vì sao bạn chỉ thấy Share mà không thấy Download. Bạn đang mở báo cáo của chiến dịch nào?",
    team: "whoever looks after Ecomdy Media reports", teamVi: "người phụ trách báo cáo của Ecomdy Media", help: "Whoever looks after Ecomdy Media reports. The request doesn't name a person.",
  },
  "c-18": {
    problem: "a weekly report that didn't arrive", problemVi: "báo cáo hằng tuần không được gửi đến",
    cause: "The report was probably never made this week. It isn't just a lost email.", proof: "Lan checked spam, and the Reports page is empty too.",
    simple: "There's no report at all, so it isn't Lan's inbox.",
    causeVi: "Có lẽ tuần này báo cáo chưa được tạo, không phải thất lạc email. Lan đã xem thư rác, và trang Reports cũng trống.",
    check: "See if this week's report was made for Lan's account, AC-20133.", checkWhy: "An empty Reports page points to the report, not to the email.",
    checkSimple: "Was the report made at all? Look there first.", checkVi: "Hãy xem báo cáo tuần này của tài khoản AC-20133 đã được tạo chưa.",
    message: "Your report isn't in Reports either, so it isn't a problem with your email. I'm checking why it's missing, and I'll update you here.",
    messageVi: "Báo cáo cũng không có trong mục Reports, nên không phải lỗi email của bạn. Mình đang kiểm tra vì sao bị thiếu và sẽ báo bạn ở đây.",
    team: "whoever looks after Ecomdy Media reports", teamVi: "người phụ trách báo cáo của Ecomdy Media", help: "Whoever looks after Ecomdy Media reports. The request doesn't name a person.",
  },
  "c-20": {
    problem: "a pixel that stopped counting purchases", problemVi: "pixel không ghi nhận đơn mua hàng",
    cause: "The purchase event probably broke when My changed their checkout.", proof: "Page views still count, so the pixel itself works. Only purchases stopped.",
    simple: "My changed the checkout page, and the pixel lost track of sales there.",
    causeVi: "Có lẽ sự kiện mua hàng bị hỏng khi My đổi trang thanh toán. Lượt xem trang vẫn được ghi nhận nên pixel vẫn hoạt động.",
    check: "Look for the purchase event on My's new order-confirmation page.", checkWhy: "That's where a purchase is counted, and My changed the checkout last week.",
    checkSimple: "Get the link to the new page and see if the purchase signal is there.", checkVi: "Hãy kiểm tra sự kiện mua hàng trên trang xác nhận đơn mới của My.",
    message: "To find out why purchases aren't counted, I need to see your new order-confirmation page. Could you send me the link here?",
    messageVi: "Để tìm hiểu vì sao đơn mua không được ghi nhận, mình cần xem trang xác nhận đơn mới. Bạn gửi link cho mình ở đây nhé?",
    team: "someone who sets up pixels", teamVi: "người chuyên cài đặt pixel", help: "Someone on the team who sets up pixels. My needs to send the link first.",
  },
  "c-16": {
    problem: "being logged out of Ads Manager every few minutes", problemVi: "việc bị đăng xuất khỏi Ads Manager liên tục",
    cause: "It's probably not the cookies, because Tuan cleared them and it still happens.", proof: "The chatbot also said private windows can log people out, and Tuan hasn't answered that part yet.",
    simple: "Clearing cookies didn't help. Maybe it's a private window, maybe the account.",
    causeVi: "Có lẽ không phải do cookie, vì Tuan đã xóa mà vẫn bị. Chatbot cũng nói cửa sổ ẩn danh có thể gây đăng xuất, và Tuan chưa trả lời phần đó.",
    check: "Ask Tuan which browser they use, and if it's a private window.", checkWhy: "It's quick to rule out. If it still happens in a normal window, the account is next.",
    checkSimple: "Ask: normal window or private window?", checkVi: "Hãy hỏi Tuan đang dùng trình duyệt nào và có phải cửa sổ ẩn danh không.",
    message: "Clearing cookies didn't fix it, so let's rule out one more thing. Which browser are you using, and is it a private window?",
    messageVi: "Xóa cookie chưa khắc phục được nên mình muốn kiểm tra thêm một điều. Bạn đang dùng trình duyệt nào, và có phải cửa sổ ẩn danh không?",
    team: "someone who knows Ads Manager logins", teamVi: "người rành về đăng nhập Ads Manager", help: "Someone who knows Ads Manager logins, if a normal window doesn't fix it.",
  },
  "c-17": {
    problem: "choosing a first service for a small shop", problemVi: "việc chọn dịch vụ đầu tiên cho cửa hàng nhỏ",
    cause: "The customer can't choose yet. Their budget is small, and they want help from a person.", proof: "The chatbot suggested Ads Manager and the Pricing page, but that didn't settle it.",
    simple: "They need advice, not a fix. We don't know enough about their shop yet.",
    causeVi: "Khách chưa chọn được vì ngân sách nhỏ và muốn có người tư vấn. Chatbot đã gợi ý Ads Manager nhưng chưa đủ.",
    check: "Ask what they sell, and what “small” means as a monthly budget.", checkWhy: "There isn't enough in the chat to recommend anything yet.",
    checkSimple: "Ask two things: what do they sell, and how much can they spend?", checkVi: "Hãy hỏi khách bán gì và ngân sách mỗi tháng khoảng bao nhiêu.",
    message: "I'm happy to help you choose. What do you sell, and roughly how much would you like to spend each month?",
    messageVi: "Mình rất sẵn lòng giúp bạn chọn. Bạn bán sản phẩm gì, và mỗi tháng bạn muốn chi khoảng bao nhiêu?",
    team: "someone in sales", teamVi: "một người bên bộ phận bán hàng", help: "Someone in sales, for the plan and the price. The request doesn't name anyone.",
  },
  "c-22": {
    problem: "a blocked account they want reopened", problemVi: "tài khoản bị khóa mà khách muốn mở lại",
    cause: "The account was blocked because its ads broke the rules on misleading health claims.", proof: "Hung says a former employee ran them, and sent proof that their access is gone. So the question is whether that proof is enough.",
    simple: "Bad ads got the account blocked. Hung says someone who left made them.",
    causeVi: "Tài khoản bị khóa vì quảng cáo vi phạm quy định về nội dung sức khỏe gây hiểu nhầm. Hung nói do nhân viên cũ chạy và đã gửi bằng chứng gỡ quyền truy cập.",
    check: "Open the proof, access-removed.png, and see if it shows the former employee's access is gone.", checkWhy: "Hung's appeal rests on that one point.",
    checkSimple: "Open the picture. Does it show the old employee is out?", checkVi: "Hãy mở file access-removed.png và xem nhân viên cũ đã bị gỡ quyền chưa.",
    message: "We have your appeal and your proof. We're reviewing both now, and you'll get our decision here.",
    messageVi: "Bên mình đã nhận được khiếu nại và bằng chứng của bạn. Bên mình đang xem xét và sẽ trả lời quyết định ở đây.",
    team: "whoever placed the block", teamVi: "người đã khóa tài khoản", help: "[Minh. They placed the block, so they know why.|You placed this block, so you know the case best. A second pair of eyes never hurts.]",
  },
  "c-5": {
    problem: "a blocked account they want reopened", problemVi: "tài khoản bị khóa mà khách muốn mở lại",
    cause: "The account was blocked because the payment method didn't match the account owner.", proof: "Chi says the card belongs to their company, and sent the business registration. The question is whether that links the card to the owner.",
    simple: "The card and the account had different names. Chi says it's a company card.",
    causeVi: "Tài khoản bị khóa vì phương thức thanh toán không khớp với chủ tài khoản. Chi nói thẻ là của công ty và đã gửi giấy đăng ký kinh doanh.",
    check: "Open business-registration.pdf and see if the company name matches the card and the account.", checkWhy: "That match is exactly what the block says is missing.",
    checkSimple: "Same company name on the paper, the card and the account?", checkVi: "Hãy mở file business-registration.pdf và xem tên công ty có khớp với thẻ và tài khoản không.",
    message: "We have your appeal and your business registration. We're reviewing both now, and you'll get our decision here.",
    messageVi: "Bên mình đã nhận được khiếu nại và giấy đăng ký kinh doanh của bạn. Bên mình đang xem xét và sẽ trả lời quyết định ở đây.",
    team: "someone who handles appeals", teamVi: "người chuyên xử lý khiếu nại", help: "Someone who handles appeals. The page only says Ecomdy placed the block, not who.",
  },
  // Partner requests: Ecomdy only sees these after someone escalates them.
  "c-6": {
    problem: "a failed top-up where the money still left the bank", problemVi: "khoản nạp thất bại nhưng ngân hàng đã trừ tiền", money: true,
    cause: "The top-up failed, but Dung's bank had already sent the money.", proof: "The chatbot said banks usually return it in 3–5 working days. Hoa asked for the bank statement line to trace it.",
    simple: "The top-up didn't work, but the bank took the money anyway.", causeVi: "Khoản nạp thất bại nhưng ngân hàng của Dung đã trừ tiền. Hoa đã xin ảnh sao kê để tra soát.",
    check: "See if Dung has sent the bank statement line.", checkWhy: "It's what we need to trace where the money went.", checkSimple: "Do we have the bank statement yet?", checkVi: "Hãy xem Dung đã gửi ảnh sao kê ngân hàng chưa.",
    message: "To trace the payment, I need the line on your bank statement that shows it. Could you send me a screenshot here?", messageVi: "Để tra soát khoản tiền, mình cần dòng giao dịch trên sao kê ngân hàng. Bạn gửi ảnh chụp cho mình ở đây nhé?",
    team: "Ecomdy's payments team", teamVi: "đội thanh toán của Ecomdy", help: "Ecomdy's payments team, once we have the bank statement.",
  },
  "c-7": {
    problem: "adding a teammate to an ad account", problemVi: "việc thêm đồng nghiệp vào tài khoản quảng cáo",
    cause: "Em wants to add a teammate and doesn't know how. The chatbot had no answer.", proof: "Nothing in the chat says anything is broken.",
    simple: "It's a how-to question. Nothing is broken.", causeVi: "Em muốn thêm đồng nghiệp nhưng chưa biết cách, và chatbot chưa có câu trả lời.",
    check: "See if Em can open the member list on the ad account.", checkWhy: "If they can, it's only a matter of steps. If not, it's about access.", checkSimple: "Can Em see the member list?", checkVi: "Hãy xem Em có mở được danh sách thành viên của tài khoản quảng cáo không.",
    message: "I can help you add your teammate. Do you see a member list when you open the ad account?", messageVi: "Mình có thể giúp bạn thêm đồng nghiệp. Khi mở tài khoản quảng cáo, bạn có thấy danh sách thành viên không?",
    team: "someone who looks after ad accounts", teamVi: "người phụ trách tài khoản quảng cáo", help: "Someone who looks after ad accounts.",
  },
  "c-8": {
    problem: "card top-ups that keep getting declined", problemVi: "việc thẻ liên tục bị từ chối khi nạp tiền", money: true,
    cause: "The card probably needs to be verified again.", proof: "The summary says so, and Giang's bank says the card itself is fine.",
    simple: "The bank is happy with the card. It needs a new check on our side.", causeVi: "Có lẽ thẻ cần được xác minh lại. Ngân hàng của Giang nói thẻ vẫn bình thường.",
    check: "See if Giang has verified the card again.", checkWhy: "The bank has already said the card is fine, so that's the step left.", checkSimple: "Is the card verified again?", checkVi: "Hãy xem Giang đã xác minh lại thẻ chưa.",
    message: "Your bank says the card is fine, so the next step is to verify it again on your account. Could you try that and tell me what you see?", messageVi: "Ngân hàng nói thẻ của bạn vẫn bình thường, nên bước tiếp theo là xác minh lại thẻ trên tài khoản. Bạn thử rồi cho mình biết kết quả nhé?",
    team: "Ecomdy's payments team", teamVi: "đội thanh toán của Ecomdy", help: "Ecomdy's payments team, if verifying the card again doesn't fix it.",
  },
  "c-10": {
    problem: "a bank transfer that isn't in their balance", problemVi: "khoản chuyển khoản chưa vào số dư", money: true,
    cause: "The transfer is probably still on its way, or it wasn't matched to Khanh's balance.", proof: "Khanh says they added the payment reference. The chat doesn't show the bank side.",
    simple: "The money was sent, but we don't know where it is now.", causeVi: "Có lẽ tiền vẫn đang chuyển, hoặc chưa được ghép vào số dư của Khanh. Khanh nói đã ghi mã tham chiếu.",
    check: "Ask Ecomdy's payments team if a transfer with Khanh's reference has arrived.", checkWhy: "Then you know if it needs matching, or if it's still with the bank.", checkSimple: "Did the money arrive?", checkVi: "Hãy hỏi đội thanh toán xem đã nhận được khoản chuyển của Khanh chưa.",
    message: "I'm checking with our payments team whether your transfer has arrived. I'll update you here as soon as I know.", messageVi: "Mình đang kiểm tra với đội thanh toán xem khoản chuyển của bạn đã đến chưa. Mình sẽ báo bạn ở đây ngay khi biết.",
    team: "Ecomdy's payments team", teamVi: "đội thanh toán của Ecomdy", help: "Ecomdy's payments team. They're the ones to check the bank side.",
  },
  "c-11": {
    problem: "changing an ad account's time zone", problemVi: "việc đổi múi giờ của tài khoản quảng cáo",
    cause: "The time zone is set when the account is created, and Linh wants a different one.", proof: "That's from the chatbot. The chat doesn't say if it can be changed later, so that's the open question.",
    simple: "The customer wants a new time zone. We don't know yet if that's possible.", causeVi: "Chatbot nói múi giờ được đặt khi tạo tài khoản, còn khách muốn đổi. Chưa rõ có đổi được không.",
    check: "Find out if a time zone can be changed after the account is created.", checkWhy: "The whole request depends on that, and I don't want to guess.", checkSimple: "Can it be changed at all? Find that out first.", checkVi: "Hãy tìm hiểu xem múi giờ có đổi được sau khi tạo tài khoản không.",
    message: "The time zone is set when the ad account is created. I'm checking if yours can still be changed, and I'll tell you here.", messageVi: "Múi giờ được đặt khi tạo tài khoản quảng cáo. Mình đang kiểm tra xem của bạn còn đổi được không và sẽ báo bạn ở đây.",
    team: "someone who looks after ad accounts", teamVi: "người phụ trách tài khoản quảng cáo", help: "Someone who looks after ad accounts, or our TikTok rep.",
  },
};

/** Solved requests only need the problem: the answers say it's done. */
const SOLVED: Record<string, [problem: string, vi: string]> = {
  "c-21": ["an old address on their invoices", "địa chỉ cũ trên hóa đơn"],
  "c-28": ["a refund that went to an expired card", "khoản hoàn tiền gửi vào thẻ đã hết hạn"],
  "c-39": ["how to copy a campaign", "cách sao chép chiến dịch"],
  "c-40": ["invoices going to an old email", "hóa đơn gửi đến email cũ"],
  "c-41": ["a report in the wrong currency", "báo cáo sai loại tiền tệ"],
  "c-42": ["a payment that failed but was still charged", "thanh toán thất bại nhưng vẫn bị trừ tiền"],
  "c-43": ["how to add a payment card", "cách thêm thẻ thanh toán"],
};

/** Any request without its own card (a new one from the chatbot, for example). Careful wording: we know less. */
function basicCard(r: R): Card {
  const money = r.issueType === "payment";
  const title = `“${r.title.replace(/[.?!]+$/, "")}”`;
  const [problem, problemVi] = SOLVED[r.id] ?? [title, title];
  const note = r.notes.at(-1);
  const base = {
    problem, problemVi, money,
    cause: "The request doesn't show the cause yet.",
    proof: note ? `The best clue is ${note.by}'s note: ${quoted(note.text)}` : `All we have is what ${who(r)} wrote: ${quoted(firstMessage(r))}`,
    simple: "We don't know why yet. Someone has to look.",
    causeVi: `Trong yêu cầu chưa rõ nguyên nhân. ${WhoVi(r)} viết: ${quoted(firstMessage(r))}`,
    message: "I'm looking into this for you now. I'll update you here as soon as I know more.",
    messageVi: "Mình đang kiểm tra giúp bạn. Mình sẽ báo bạn ở đây ngay khi biết thêm.",
  };
  if (r.appeal) return {
    ...base, problem: "a blocked account they want reopened", problemVi: "tài khoản bị khóa mà khách muốn mở lại",
    cause: `The account was blocked for this reason: ${quoted(r.appeal.blockReason)}`, proof: `${Who(r)} answered: ${quoted(r.appeal.explanation)}`,
    simple: "The account is locked, and the customer says that's a mistake.", causeVi: `Tài khoản bị khóa với lý do: ${quoted(r.appeal.blockReason)}`,
    check: `Open the proof${r.appeal.proof[0] ? `, ${r.appeal.proof[0]},` : ""} and compare it with the block reason.`, checkWhy: "The appeal stands or falls on that match.",
    checkSimple: "Does the proof answer the block reason?", checkVi: "Hãy mở bằng chứng và so với lý do bị khóa.",
    message: "We have your appeal and your proof. We're reviewing both now, and you'll get our decision here.",
    messageVi: "Bên mình đã nhận được khiếu nại và bằng chứng của bạn. Bên mình đang xem xét và sẽ trả lời quyết định ở đây.",
    team: "someone who handles appeals", teamVi: "người chuyên xử lý khiếu nại", help: "Someone who handles appeals, or whoever placed the block.",
  };
  return {
    ...base,
    check: money ? "Find the payment first: the day, the amount and how they paid." : `Try to see the problem yourself${r.accountId ? ` on account ${r.accountId}` : ""}.`,
    checkWhy: money ? "With those three, the payments team can look it up." : "If you can see it too, you know it's on our side.",
    checkSimple: money ? "Find the payment. When was it, and how much?" : "Look for yourself. Do you see it too?",
    checkVi: money ? "Hãy tìm khoản thanh toán trước: ngày, số tiền và cách thanh toán." : "Bạn hãy thử xem có gặp đúng vấn đề đó không.",
    team: money ? "Ecomdy's payments team" : "your team leader", teamVi: money ? "đội thanh toán của Ecomdy" : "trưởng nhóm của bạn",
    help: money ? "Ecomdy's payments team is a good place to start." : "The request doesn't name anyone. Your team leader will know who to ask.",
  };
}

/** Fills in [Minh has|You've]: the second part when the name in the first part is the person signed in. */
const forMe = (r: R, t: string) => t.replace(/\[([^|\]]+)\|([^\]]+)\]/g, (_, them: string, you: string) => (r.me && new RegExp(`^(\\w+ )?${r.me}\\b`).test(them) ? you : them));

// ---------- 4. DEMO: hand-written answers for #c-25 and #c-12 ----------
// These replace the TOPICS answers above, for that request only. Leave a part out and the normal answer is used.
// Once the request is solved, the normal answers take over (they know it's done).

type DemoTopic = Partial<Omit<Topic, "ask">>;

const DEMO: Record<string, Partial<Record<TopicId, DemoTopic>>> = {
  // ===== #c-25 · Khoa · Nova Growth · Top-up stuck as pending =====
  "c-25": {
    why: {
      button: () => "Why is Khoa's top-up stuck?",
      say: [
        () => "The payment got halfway. Khoa's bank approved it, but the money never moved, so the top-up still says pending. Tuan at Nova Growth can't see what's holding it up. The payment provider should be able to tell us.",
        () => "It's stuck between Khoa's bank and the payment provider. Tuan's note says the payment is authorised but never settled. In plain words: the bank said yes, and then nothing happened. What I can't see is why.",
        () => "Because the payment was approved but not finished. The chatbot said card top-ups usually clear within an hour, and Khoa has waited more than a day. Something is holding it up, and a check with the provider should show what.",
      ],
      simple: () => "The bank said yes, but the money hasn't moved yet. We don't know why. The payment provider can look.",
      short: () => "Khoa's payment was approved but never finished, so it still says pending.",
      because: () => "I'm going by Tuan's note: “the payment shows as authorised but never settled.” Authorised means the bank said yes. Settled means the money moved. We only have the first half.",
      vi: () => "Thanh toán mới đi được nửa đường. Ngân hàng của Khoa đã duyệt nhưng tiền chưa được chuyển, nên khoản nạp vẫn báo đang chờ. Tuan bên Nova Growth không thấy được lý do, nên mình cần hỏi nhà cung cấp thanh toán.",
    },
    provider: {
      button: () => "Why can't we see the payment provider's side?",
      say: [
        () => "That “we” is Nova Growth, not us. It's from Tuan's note. They can see the bank approved the payment, but not what happened after that. Tuan says Ecomdy can check with the provider, so that part is ours to do.",
        () => "Nova Growth can't see it, but we can ask. Tuan's note says Ecomdy can check with the provider. It doesn't say why partners don't get that view, so I can't tell you that part.",
        () => "It's Nova Growth who can't see it. For Tuan, the payment says authorised and then goes quiet. The rest sits with the provider, which is why Tuan passed it to us.",
      ],
      simple: () => "Nova Growth can't look inside the payment provider's system. We can ask the provider for them. That's why Tuan sent it to us.",
      short: () => "Nova Growth can't see it, but we can ask the provider.",
      because: () => "Tuan's note says it in one line: “Ecomdy can check with the provider.” It doesn't explain why Nova Growth can't, so I won't guess.",
      vi: () => "“We” ở đây là Nova Growth, không phải mình. Họ chỉ thấy ngân hàng đã duyệt, không thấy bước tiếp theo. Tuan ghi chú rằng Ecomdy có thể kiểm tra với nhà cung cấp thanh toán, nên phần đó là việc của mình.",
    },
    check: {
      say: [
        () => "Ask the payment provider one thing: why was this payment approved but never settled? Give them Khoa's account ID, NV-3048. Their answer tells you what to do next.",
        () => "Start with the payment provider. Nova Growth has already looked on their side and found nothing, so checking there again won't help. Ask if the payment is still open, failed, or waiting for something.",
        () => "Get the provider to look up the payment. They may ask for the amount and the exact time, and neither is in the chat. If they do, ask Khoa for both in one message.",
      ],
      simple: () => "Ask the payment provider: “What happened to Khoa's payment?” That's the one thing we don't know.",
      short: () => "Ask the payment provider why the payment never settled.",
      because: () => "Tuan already looked on Nova Growth's side and found nothing. The provider is the one place nobody has checked yet.",
      vi: () => "Hãy hỏi nhà cung cấp thanh toán: vì sao khoản này được duyệt mà chưa hoàn tất? Gửi kèm mã tài khoản của Khoa là NV-3048. Nova Growth đã kiểm tra phía họ và không thấy gì.",
    },
    tell: {
      say: [
        () => "Tell Khoa where the payment is and what you're doing about it. I left out a time, because we don't have one. Ask the provider first, so this is true when you send it.",
        () => "Keep it honest: approved, not finished, and you're on it. I wouldn't promise a time yet.",
        () => "Khoa has waited more than a day and already got one “passed it on” message. So I'd start with what we know.",
      ],
      because: () => "Khoa already heard that a specialist team would look at it. Another “please wait” won't help much, so I said what's really going on. There's no time or amount, because the request doesn't give us either.",
      message: () => ({
        plain: [
          "Hi Khoa, thanks for waiting. Your bank approved the payment, but it hasn't finished going through, so your top-up still shows as pending. I'm checking with the payment provider to find out why. I'll update you here as soon as I hear back.",
          "Hi Khoa, I've looked at your top-up. The payment was approved, but the money hasn't moved yet. I'm asking the payment provider what's holding it up, and I'll write to you here when I know more.",
          "Hi Khoa, a quick update on your top-up. It still says pending because the payment was approved but not completed. I'm checking this with the payment provider now, and I'll tell you here what they say.",
        ],
        friendly: "Hi Khoa! Thanks so much for your patience. I know a day is a long time to wait for a top-up. The good news is that your bank approved the payment. It just hasn't finished going through yet. I'm checking with the payment provider, and I'll message you here as soon as I know more.",
        sorry: "Hi Khoa, I'm really sorry about this. You've waited more than a day for something that should be quick. Your bank approved the payment, but it hasn't finished going through. I'm checking why with the payment provider, and I'll update you here as soon as I hear back.",
        short: "Hi Khoa, your payment was approved but hasn't finished going through. I'm checking why with the payment provider and will update you here.",
        vi: "Chào Khoa, cảm ơn bạn đã chờ. Ngân hàng đã duyệt thanh toán của bạn nhưng giao dịch chưa hoàn tất, nên khoản nạp vẫn báo đang chờ. Mình đang kiểm tra với nhà cung cấp thanh toán để tìm nguyên nhân và sẽ báo bạn ở đây ngay khi có tin.",
        viFriendly: "Chào Khoa! Cảm ơn bạn rất nhiều vì đã kiên nhẫn. Mình biết chờ cả ngày cho một khoản nạp là khá lâu. Tin vui là ngân hàng đã duyệt thanh toán của bạn, chỉ là giao dịch chưa hoàn tất thôi. Mình đang kiểm tra với nhà cung cấp thanh toán và sẽ nhắn bạn ở đây ngay khi có tin nhé.",
        viSorry: "Chào Khoa, mình rất xin lỗi vì sự cố này. Bạn đã phải chờ hơn một ngày cho một việc đáng lẽ rất nhanh. Ngân hàng đã duyệt thanh toán nhưng giao dịch chưa hoàn tất. Mình đang kiểm tra nguyên nhân với nhà cung cấp thanh toán và sẽ báo bạn ở đây ngay khi có tin.",
        viShort: "Chào Khoa, thanh toán của bạn đã được duyệt nhưng chưa hoàn tất. Mình đang kiểm tra với nhà cung cấp thanh toán và sẽ báo bạn ở đây.",
      }),
    },
    time: {
      say: [
        (r) => `I don't know yet, and I'd rather not guess. It depends on what the payment provider says. ${Clock(r)} I'd send Khoa an update now, even without a date.`,
        () => "There's no date yet. The chatbot said bank checks can take up to 1 working day, but Khoa was already past that. The payment provider is the one to ask.",
        () => "Nobody has given a time in this request. Once the provider says why it's stuck, you'll have something real to tell Khoa. Until then, I'd only promise an update.",
      ],
      simple: () => "I don't know. The payment provider has to tell us what went wrong first.",
      short: () => "I don't know yet. It depends on the payment provider.",
      because: () => "We don't know why the payment stopped, so any time would be a guess. Khoa has already waited past one estimate.",
      vi: (r) => `Mình chưa biết và không muốn đoán. Còn tùy nhà cung cấp thanh toán trả lời thế nào. ${ClockVi(r)} Bạn nên cập nhật cho Khoa ngay, dù chưa có ngày cụ thể.`,
      message: () => ({
        plain: [
          "Hi Khoa, I don't have an exact time yet, and I don't want to guess. I'm finding out why the payment hasn't finished, and I'll tell you here as soon as I know.",
          "Hi Khoa, I can't give you a time yet. It depends on what the payment provider finds. I'll write to you here as soon as they answer.",
          "Hi Khoa, I know you want to know when this will be done. I don't have a time yet, but I'm on it, and I'll update you here.",
        ],
        friendly: "Hi Khoa! I wish I had an exact time for you, but I don't yet, and I don't want to guess. I'm checking with the payment provider, and you'll hear from me here as soon as I know. Thanks for bearing with us!",
        sorry: "Hi Khoa, I'm sorry, I still don't have a time for you. I know you've waited more than a day. I'm checking with the payment provider, and I'll tell you here as soon as I know.",
        short: "Hi Khoa, I don't have a time yet. I'll tell you here as soon as I know.",
        vi: "Chào Khoa, hiện mình chưa có thời gian chính xác và không muốn đoán bừa. Mình đang tìm hiểu vì sao giao dịch chưa hoàn tất và sẽ báo bạn ở đây ngay khi biết.",
        viFriendly: "Chào Khoa! Mình rất muốn cho bạn một thời gian cụ thể, nhưng hiện mình chưa có và không muốn đoán. Mình đang kiểm tra với nhà cung cấp thanh toán và sẽ nhắn bạn ở đây ngay khi biết. Cảm ơn bạn đã thông cảm nhé!",
        viSorry: "Chào Khoa, mình xin lỗi vì vẫn chưa có thời gian cụ thể cho bạn. Mình biết bạn đã chờ hơn một ngày. Mình đang kiểm tra với nhà cung cấp thanh toán và sẽ báo bạn ở đây ngay khi biết.",
        viShort: "Chào Khoa, mình chưa có thời gian cụ thể. Mình sẽ báo bạn ở đây ngay khi biết.",
      }),
    },
    who: {
      say: [
        () => "The payment provider, because they can see where the payment stopped. The request doesn't name a contact there, so I'd go through Ecomdy's payments team. For background, ask Tuan at Nova Growth.",
        () => "Start with Ecomdy's payments team and ask them to check with the provider. Tuan at Nova Growth looked at it first, so they can fill in the gaps.",
        () => "Two to try. Tuan at Nova Growth knows what's been checked. The payment provider knows what hasn't. I'd go to the provider first.",
      ],
      simple: () => "Ask the payment provider. They can see what we can't.",
      short: () => "The payment provider. Tuan at Nova Growth for background.",
      because: () => "Tuan's escalation note asks for “a check with the payment provider”, and nobody in the chat has seen that side.",
      vi: () => "Nhà cung cấp thanh toán, vì họ thấy được giao dịch dừng ở đâu. Bạn có thể nhờ đội thanh toán của Ecomdy liên hệ. Muốn biết bối cảnh, hãy hỏi Tuan bên Nova Growth.",
    },
    refund: {
      say: [
        () => "I don't know our refund policy, so please check with Ecomdy billing. It may be too early anyway. This payment never settled, so I'd first ask the provider if any money has moved.",
        (r) => `I can't answer that safely. Nothing in this request says how refunds work, but Ecomdy billing would know. ${askedForMoney(r) ? "Khoa has asked about money, so I'd find out before you reply." : "Khoa hasn't asked for a refund either. They just want the top-up to go through."}`,
        () => "I'm not sure, and a wrong answer about money is hard to take back. Ask Ecomdy billing about the policy, and the payment provider about this payment. Khoa may want to know both.",
      ],
      simple: () => "I don't know the refund rules. Ecomdy billing does. Also, the money may not have left Khoa's bank yet.",
      because: () => "The policy isn't written in this request. And “never settled” means the money may not have moved, so there may be nothing to refund.",
      vi: () => "Mình không biết chính sách hoàn tiền nên bạn hãy hỏi bộ phận thanh toán của Ecomdy. Ngoài ra, thanh toán này chưa hoàn tất, nên trước tiên hãy hỏi nhà cung cấp xem tiền đã được chuyển chưa.",
    },
    urgent: {
      say: [
        (r) => `${r.waiting ? "It can wait until Khoa answers." : `Yes. A customer's money is stuck, and it's marked ${r.urgency}. ${Clock(r)} I'd do this one before the rest.`}`,
        (r) => `${r.waiting ? "Not right now. The next move is Khoa's." : `I'd say so. Khoa has waited more than a day for a top-up that should be quick. ${Clock(r)} Even a short update would help.`}`,
        (r) => `${r.waiting ? "No, nothing to do until Khoa answers." : `Yes, for two reasons. It's about money, and Khoa has already been told to wait once. ${Clock(r)}`}`,
      ],
    },
    summary: {
      say: [
        (r) => `Khoa, a Nova Growth customer, made a card top-up that has said pending for more than a day. The bank approved it, but the money never moved. Tuan couldn't see why, so it came to us. ${now(r)}`,
        (r) => `In short: Khoa's top-up is stuck halfway. Approved, not settled. Nova Growth has checked their side and found nothing, so the next step is the payment provider. ${now(r)}`,
        (r) => `One stuck payment. Khoa topped up by card, the bank said yes, and it stopped there. Tuan at Nova Growth asked us to check with the provider. ${now(r)}`,
      ],
      simple: () => "Khoa paid, but the money is stuck on the way. We need to ask the payment provider why.",
      short: () => "Khoa's card top-up was approved but never went through. The payment provider needs to look.",
      vi: (r) => `Khoa, khách của Nova Growth, nạp tiền bằng thẻ nhưng hơn một ngày vẫn báo đang chờ. Ngân hàng đã duyệt mà tiền chưa chuyển. Tuan không thấy lý do nên chuyển lên cho mình. ${nowVi(r)}`,
    },
    soFar: {
      say: [
        (r) => `Khoa said the top-up was stuck on pending. The chatbot said it could take a working day, but it had already been longer. Tuan looked, found it approved but not settled, and passed it to us. ${now(r)}`,
        (r) => `Three things. Khoa asked the chatbot, and its answer didn't help. Tuan at Nova Growth checked and couldn't see why it's stuck. Then Tuan escalated it to us. ${now(r)}`,
        (r) => `Khoa waited more than a day, then asked for more help. Tuan at Nova Growth found the payment, but not the reason. So it came to Ecomdy. ${now(r)}`,
      ],
      vi: (r) => `Khoa báo khoản nạp bị kẹt. Chatbot nói có thể mất một ngày làm việc, nhưng Khoa đã chờ lâu hơn. Tuan bên Nova Growth kiểm tra, thấy đã duyệt mà chưa hoàn tất, rồi chuyển lên cho mình. ${nowVi(r)}`,
    },
  },

  // ===== #c-12 · Nam · Brightway Ads · Invoice without a tax number =====
  "c-12": {
    why: {
      button: () => "Why is the tax number missing?",
      say: [
        (r) => `The tax number is probably missing from Nam's company details, and invoices copy those. ${nobodyReplied(r) ? "It's also stuck because nobody has replied to Nam yet. " : ""}I can't see the account from here, so check that before you tell Nam.`,
        () => "Most likely Nam's account has no tax number saved. The chatbot said invoices use the company details on the account, so an empty field there means nothing to print. That's a good guess, not a fact.",
        () => "It looks like a missing detail, not a broken invoice. If the tax number was never added to Nam's company details, the invoice has nothing to show. One look at the account will tell you.",
      ],
      simple: () => "The invoice copies what's in Nam's account. The tax number is probably not in there. So it's not on the invoice.",
      short: () => "Nam's company details probably have no tax number in them.",
      because: () => "The chatbot told Nam that invoices “use the company details on your account”. Nam's invoice has no tax number. Put those together, and the account is the first place to look.",
      vi: (r) => `Có lẽ thông tin công ty của Nam chưa có mã số thuế, mà hóa đơn lấy thông tin từ đó. ${nobodyReplied(r) ? "Yêu cầu còn bị chậm vì chưa ai trả lời Nam. " : ""}Bạn hãy kiểm tra tài khoản trước khi nói với Nam.`,
    },
    provider: {
      say: [
        () => "There's no payment provider in this one. Nam's invoice is missing a tax number, so it's about company details, not a payment. Were you thinking of another request?",
        () => "That doesn't come up here. Nobody is missing any money. Nam just needs their tax number on an invoice.",
        () => "I don't think the provider can help with this. The invoice takes its text from Nam's company details, so that's where I'd look.",
      ],
      simple: () => "This one isn't about a payment. A tax number is missing on an invoice.",
      short: () => "No payment provider here. It's about an invoice.",
      because: () => "Nam only talks about the invoice, and nobody mentions a payment that went wrong.",
      vi: () => "Yêu cầu này không liên quan đến nhà cung cấp thanh toán. Hóa đơn của Nam thiếu mã số thuế, nên vấn đề nằm ở thông tin công ty.",
    },
    check: {
      say: [
        () => "Open Nam's company details (account AC-10531) and see if a tax number is saved. If it's empty, that's your answer. If it's there, the invoice itself needs a closer look.",
        () => "Start with Billing → Company details for AC-10531. The invoice gets its text from there. Then ask Nam for the right tax number, because it isn't in the chat.",
        () => "One quick look: does account AC-10531 have a tax number? That tells you if Nam needs to add something, or if billing needs to fix something.",
      ],
      simple: () => "Look in Nam's account. Is there a tax number? If not, that's the problem.",
      short: () => "See if a tax number is saved on account AC-10531.",
      because: () => "The invoice shows what's in the account. So the account tells you which half of the problem you have.",
      vi: () => "Hãy mở thông tin công ty của Nam (tài khoản AC-10531) xem đã có mã số thuế chưa. Nếu trống, đó là nguyên nhân. Nếu đã có, cần xem lại chính hóa đơn.",
    },
    tell: {
      say: [
        () => "Ask Nam to check one thing, and say you'll look into this invoice. I didn't promise a new one, because I don't know if an old invoice can be changed.",
        () => "Keep it practical. Nam needs to know where the tax number goes, and that you haven't forgotten the invoice they already have.",
        () => "I'd give Nam one clear step. If the tax number is already there, their answer tells you that too.",
      ],
      because: () => "The tax number isn't in the chat, so we need something from Nam either way. I left out a new invoice, because nothing here says if an old one can be changed.",
      message: () => ({
        plain: [
          "Hi Nam, thanks for waiting. Invoices use the company details on your account. Could you check that your tax number is in Billing → Company details? If it isn't, please add it and tell me here. I'll ask our billing team about the invoice you already have.",
          "Hi Nam, I've looked into your invoice. The tax number comes from your company details, so please check that it's in Billing → Company details. Let me know what you see, and I'll take it from there.",
          "Hi Nam, here's a quick update on your invoice. It takes the tax number from Billing → Company details. Is yours filled in there? Once I know, I'll check what we can do about this invoice.",
        ],
        friendly: "Hi Nam! Thanks so much for your patience. I think I know where to look. Invoices take the tax number from Billing → Company details. Could you check if yours is in there? If not, just add it and tell me, and I'll ask our billing team about the invoice you already have. Happy to help if you get stuck!",
        sorry: "Hi Nam, I'm sorry about the missing tax number, and for keeping you waiting. Invoices use the company details on your account. Could you check that your tax number is in Billing → Company details? I'll ask our billing team about the invoice you already have.",
        short: "Hi Nam, could you check that your tax number is in Billing → Company details? Invoices take it from there.",
        vi: "Chào Nam, cảm ơn bạn đã chờ. Hóa đơn lấy thông tin công ty từ tài khoản của bạn. Bạn kiểm tra giúp mình mã số thuế đã có trong Billing → Company details chưa nhé? Nếu chưa, bạn thêm vào rồi báo mình ở đây. Mình sẽ hỏi bộ phận thanh toán về hóa đơn bạn đang có.",
        viFriendly: "Chào Nam! Cảm ơn bạn rất nhiều vì đã kiên nhẫn. Mình nghĩ mình biết cần xem ở đâu rồi. Hóa đơn lấy mã số thuế từ Billing → Company details. Bạn xem giúp mình đã có ở đó chưa nhé? Nếu chưa, bạn cứ thêm vào rồi nhắn mình, mình sẽ hỏi bộ phận thanh toán về hóa đơn bạn đang có. Cần gì bạn cứ hỏi nhé!",
        viSorry: "Chào Nam, mình xin lỗi vì hóa đơn thiếu mã số thuế và vì đã để bạn phải chờ. Hóa đơn lấy thông tin từ tài khoản của bạn. Bạn kiểm tra giúp mình mã số thuế đã có trong Billing → Company details chưa nhé? Mình sẽ hỏi bộ phận thanh toán về hóa đơn bạn đang có.",
        viShort: "Chào Nam, bạn kiểm tra giúp mình mã số thuế đã có trong Billing → Company details chưa nhé? Hóa đơn lấy thông tin từ đó.",
      }),
    },
    time: {
      say: [
        (r) => `I can't give you a date. If the tax number just needs adding, that part is in Nam's hands. How long a corrected invoice takes, I don't know. Ecomdy billing could tell you. ${Clock(r)}`,
        () => "No date yet, sorry. First we need to know if the tax number is missing from the account. After that, Ecomdy billing can say what happens with the invoice, and how long it takes.",
        () => "I don't know, and nobody has said. I'd tell Nam what the next step is instead of a time. That's something you can keep.",
      ],
      simple: () => "I don't know. First we check the account. Then billing can say how long the invoice takes.",
      short: () => "I don't know. Ecomdy billing could tell you.",
      because: () => "Nothing in the chat says how long a corrected invoice takes, or if an old one can be changed at all.",
      vi: (r) => `Mình chưa có ngày cụ thể. Trước hết cần biết tài khoản đã có mã số thuế chưa. Sau đó bộ phận thanh toán của Ecomdy mới nói được việc sửa hóa đơn mất bao lâu. ${ClockVi(r)}`,
      message: () => ({
        plain: [
          "Hi Nam, I don't have an exact time for the invoice yet, and I don't want to guess. I'm checking with our billing team, and I'll tell you here as soon as I know.",
          "Hi Nam, I can't give you a time yet. I'm asking our billing team about your invoice, and I'll write to you here when they answer.",
          "Hi Nam, I know you need this invoice. I don't have a time yet, but I'm on it, and I'll update you here.",
        ],
        friendly: "Hi Nam! I wish I had an exact time for you, but I don't yet. I'm asking our billing team about your invoice, and you'll hear from me here as soon as I know. Thanks for bearing with us!",
        sorry: "Hi Nam, I'm sorry, I don't have a time for you yet. I'm asking our billing team about your invoice, and I'll tell you here as soon as I know.",
        short: "Hi Nam, I don't have a time yet. I'll tell you here as soon as I know.",
        vi: "Chào Nam, hiện mình chưa có thời gian chính xác cho hóa đơn và không muốn đoán bừa. Mình đang hỏi bộ phận thanh toán và sẽ báo bạn ở đây ngay khi biết.",
        viFriendly: "Chào Nam! Mình rất muốn cho bạn một thời gian cụ thể nhưng hiện chưa có. Mình đang hỏi bộ phận thanh toán về hóa đơn của bạn và sẽ nhắn bạn ở đây ngay khi biết. Cảm ơn bạn đã thông cảm nhé!",
        viSorry: "Chào Nam, mình xin lỗi vì chưa có thời gian cụ thể cho bạn. Mình đang hỏi bộ phận thanh toán về hóa đơn và sẽ báo bạn ở đây ngay khi biết.",
        viShort: "Chào Nam, mình chưa có thời gian cụ thể. Mình sẽ báo bạn ở đây ngay khi biết.",
      }),
    },
    who: {
      say: [
        (r) => `Ecomdy billing, if the invoice has to be made again. Nam is the one who can give you the right tax number.${r.escalation?.by ? ` And ${r.escalation.by} at Brightway Ads sent it to us, so they know the background.` : ""}`,
        () => "Two people. Nam for the tax number itself, because it isn't in the chat. Ecomdy billing for the invoice.",
        () => "I'd go to Ecomdy billing. First check if the tax number is in Nam's account, so you can tell them exactly what's wrong.",
      ],
      simple: () => "Ask Nam for the number. Ask Ecomdy billing about the invoice.",
      short: () => "Ecomdy billing for the invoice, Nam for the number.",
      because: () => "It's an invoice question, so billing is the natural place. That's my reading, though. The request doesn't name anyone.",
      vi: () => "Bộ phận thanh toán của Ecomdy, nếu cần xuất lại hóa đơn. Còn mã số thuế đúng thì hỏi Nam, vì trong chat chưa có.",
    },
    refund: {
      say: [
        () => "I don't know our refund policy, but I don't think you need it here. Nam wants a correct invoice, not money back. If a refund does come up, Ecomdy billing is the team to ask.",
        () => "That's one for Ecomdy billing. The policy isn't in this request, so I won't guess. Nam only asked for a tax number on the invoice.",
        () => "I'm not sure, and I'd rather not make up a rule. Ecomdy billing can tell you. For Nam, though, the fix is the invoice.",
      ],
      because: () => "Nothing in the chat mentions money back, and the policy isn't written here. A guess from me could end up as a promise to Nam.",
      vi: () => "Mình không biết chính sách hoàn tiền, nhưng ở đây có lẽ không cần. Nam chỉ muốn hóa đơn đúng. Nếu cần, bạn hãy hỏi bộ phận thanh toán của Ecomdy.",
    },
    summary: {
      say: [
        (r) => `Nam, a Brightway Ads customer, needs an invoice with their company's tax number on it. The one they have doesn't show it, probably because it's missing from their company details. ${now(r)}`,
        (r) => `In short: Nam's invoice has no tax number. The next step is to see if it's in their account. ${now(r)}`,
        (r) => `It's a small one. Nam has an invoice, the tax number isn't on it, and the chatbot couldn't fix that. ${now(r)}`,
      ],
      simple: () => "Nam's invoice is missing the company's tax number. We need to find out if it's in their account.",
      short: () => "Nam needs a tax number on an invoice.",
    },
    soFar: {
      say: [
        (r) => `Nam asked for an invoice with a tax number. The chatbot said invoices use the company details on the account, but Nam's still didn't have it. ${steps(r)} ${now(r)}`,
        (r) => `Not much yet. Nam and the chatbot went back and forth once, and the invoice still has no tax number. ${steps(r)} ${now(r)}`,
        (r) => `Nam wants a tax number on the invoice, and the chatbot could only point to the invoice page. ${steps(r)} ${now(r)}`,
      ],
    },
  },
};

/** Highlighted lines worth a hand-written explanation. `has`: part of the highlighted text. */
const LINES: Record<string, { has: string; say: [string, string, string]; simple: string; vi: string }[]> = {
  "c-25": [
    { has: "authorised but never settled",
      say: [
        "Tuan is saying the payment is half done. “Authorised” means Khoa's bank said yes. “Settled” means the money moved, and that part never happened. Nova Growth can't see why, so Tuan hopes we can find out.",
        "That's the key line in this request. The bank approved Khoa's payment, but it was never completed. Nova Growth can't look any further, and Tuan thinks we can.",
        "In plain words: the bank said yes, then it went quiet. Tuan can't see the provider's side, so they passed that question to us.",
      ],
      simple: "The bank said yes. The money didn't move. Tuan can't see why, and hopes we can.",
      vi: "Tuan muốn nói thanh toán mới xong một nửa. Ngân hàng của Khoa đã duyệt, nhưng tiền chưa được chuyển. Nova Growth không thấy được lý do nên nhờ mình tìm hiểu." },
    { has: "nothing on our side",
      say: [
        "“Our side” is Nova Growth. Tuan checked there and found no reason for the delay. So Tuan wants us to ask the payment provider.",
        "Tuan is telling us not to look at Nova Growth again. They found nothing there. The next place to check is the payment provider.",
        "It means Nova Growth has done its part. The top-up is still pending, and the answer is probably with the payment provider.",
      ],
      simple: "Tuan looked and found nothing. Now it's our turn to ask the payment provider.",
      vi: "“Our side” là Nova Growth. Tuan đã kiểm tra và không thấy lý do, nên nhờ mình hỏi nhà cung cấp thanh toán." },
    { has: "payment provider's side",
      say: [
        "“We” is Nova Growth. They can see that the bank approved the payment, but not what the payment provider did with it. That's the missing piece, and we can ask for it.",
        "Tuan means they can't look any further. What happened after the bank said yes is only visible to the payment provider.",
        "It's Tuan saying: this is as far as I can see. The rest is with the payment provider, so they're asking us to check.",
      ],
      simple: "Nova Growth can't see what the payment provider sees. We can ask.",
      vi: "“We” là Nova Growth. Họ thấy ngân hàng đã duyệt, nhưng không thấy phía nhà cung cấp thanh toán. Mình có thể hỏi giúp." },
    { has: "specialist team",
      say: [
        "The “specialist team” is us. Tuan didn't say Ecomdy, because Khoa only knows Nova Growth. It also means Khoa is now waiting for our reply in this chat.",
        "That's Tuan's polite way of saying “I've sent this to Ecomdy”. Khoa doesn't know our name, so keep it that way when you reply.",
        "It means us. Khoa was told we'd reply right here in the chat.",
      ],
      simple: "The specialist team is us. Khoa is waiting for our reply.",
      vi: "“Specialist team” chính là mình. Tuan không nhắc đến Ecomdy vì Khoa chỉ biết Nova Growth. Khoa đang chờ mình trả lời trong chat này." },
  ],
  "c-2": [
    { has: "billing access",
      say: [
        "Hoa is saying Brightway can't give the money back themselves. Refunds need access that only our side has, so the next step is with Ecomdy billing.",
        "It means Brightway is stuck. They can see that An was charged twice, but they can't refund it. We have to.",
        "In short: this one is for Ecomdy billing. Brightway has no button for refunds.",
      ],
      simple: "Brightway can't give the money back. Our billing team has to do it.",
      vi: "Hoa muốn nói Brightway không tự hoàn tiền được. Việc này cần bộ phận thanh toán của Ecomdy." },
  ],
  "c-12": [
    { has: "company details on your account",
      say: [
        "The invoice doesn't have its own text. It copies what's saved on Nam's account. So if the tax number isn't saved there, the invoice can't show it.",
        "That's the best clue here. Whatever is in Nam's company details ends up on the invoice, and a gap there is a gap on paper.",
        "It means the fix probably starts in the account, not in the invoice. Check Nam's company details first.",
      ],
      simple: "The invoice copies Nam's account. No number there, no number on the invoice.",
      vi: "Hóa đơn sao chép thông tin đã lưu trong tài khoản của Nam. Nếu ở đó chưa có mã số thuế thì hóa đơn cũng không có." },
    { has: "invoice has no tax number",
      say: [
        "Nam opened the invoice and their company's tax number wasn't on it. That's the ID the tax office gives a company, and accountants often want it on invoices.",
        "That's the whole problem in one line. Nam's invoice came out without the company's tax number. It's probably missing from their account.",
        "Nam is telling us the chatbot's answer didn't work. They have the invoice, but the tax number still isn't on it.",
      ],
      simple: "A number that should be on Nam's invoice isn't there.",
      vi: "Nam đã xem hóa đơn và không thấy mã số thuế của công ty. Có lẽ mã này chưa có trong tài khoản." },
  ],
};

/** "Write with eDev" in the empty reply box asks this. */
export const tellQuestion = (r: R): string => button(r, "tell");

/** The 3 questions on an empty panel. Every one must have an answer above. */
export function suggestions(r: R): string[] {
  if (r.id === "c-25" && !r.solved) return [button(r, "why"), "What does “authorised” mean?", button(r, "tell")];
  const ids: TopicId[] = r.solved ? ["soFar", "owner", "customer"]
    : r.id === "c-12" || r.appeal ? ["why", "check", "tell"]
    : r.waiting ? ["summary", "last", "check"]
    : r.escalation ? ["escalated", "check", "tell"]
    : ["why", "check", "tell"];
  return ids.map((id) => button(r, id));
}

// ---------- 5. SMALL TALK, and when it doesn't know ----------

const TALK: { ask: string[]; say: [Say, Say, Say]; vi: Say }[] = [
  { ask: ["who|what are you", "are you ai|bot|robot|real|human|claude|chatgpt|person", "what is edev", "who edev", "edev", "your name", "what can you do", "how do you work", "ban la ai"],
    say: [
      (r) => `I'm a demo of eDev, a helper for the support team. My answers are samples, made from what's in this request. The real one would use Claude and know our products. Want to try me on ${whose(r)} request?`,
      () => "This is a demo of eDev. I read the open request and help you understand it or write a reply. My answers are samples for now, so check them before you send anything.",
      () => "I'm eDev, but only the demo version. There's no real AI behind me yet. I can explain this request, suggest what to check, and draft a message.",
    ],
    vi: () => "Mình là bản demo của eDev, trợ lý cho đội hỗ trợ. Các câu trả lời của mình chỉ là mẫu, dựa trên yêu cầu đang mở. Bản thật sẽ dùng Claude." },
  { ask: ["thanks|thank|thx|ty|thankyou|cheers", "appreciate", "cam on"],
    say: [
      (r) => (r.solved ? "You're welcome! Nice to see this one closed." : `You're welcome! Good luck with ${whose(r)} request.`),
      () => "Any time! I'm here if something else comes up.",
      () => "Happy to help. Shout if you get stuck.",
    ],
    vi: () => "Không có gì! Cần gì bạn cứ hỏi nhé." },
  { ask: ["bye|goodbye", "see you|ya", "tam biet"],
    say: [() => "See you! This chat stays here until you sign out or refresh.", () => "Bye! Come back any time.", () => "Talk soon!"],
    vi: () => "Hẹn gặp lại bạn!" },
  { ask: ["hi|hello|hey|hiya|yo|morning|afternoon|evening", "how are you|things", "chao|alo"],
    say: [
      (r) => `Hi${r.me ? ` ${r.me}` : ""}! What would you like to know about ${whose(r)} request?`,
      () => "Hey! I've got the request open. Where should we start?",
      (r) => `Hello! I can explain this one, or help you write to ${who(r)}. What do you need?`,
    ],
    vi: (r) => `Chào bạn! Bạn muốn biết gì về yêu cầu của ${whoVi(r)}?` },
  { ask: ["ok|okay|okey|cool|great|nice|perfect|awesome|good|got|alright|understood|yes|yep|yeah|sure|lol|haha"],
    say: [() => "Great. Anything else on this one?", () => "Good. I'm here if you need more.", (r) => `Sounds good. Want help with a message to ${who(r)}?`],
    vi: () => "Tốt rồi. Bạn cần gì thêm không?" },
  { ask: ["help"],
    say: [
      (r) => `Sure. I can explain this request, tell you what to check first, or write a message to ${who(r)}. Which one?`,
      () => "Of course. What's the tricky part?",
      () => "Happy to. Tell me what you need: an explanation, a next step, or a message?",
    ],
    vi: (r) => `Được chứ. Mình có thể giải thích yêu cầu này, gợi ý bước tiếp theo, hoặc viết tin nhắn cho ${whoVi(r)}.` },
  { ask: ["no|nope|nah|nothing|sorry"],
    say: [() => "No problem. I'm here if you need me.", () => "All good. Ask me any time.", () => "Okay! Just type if something comes up."],
    vi: () => "Không sao. Khi nào cần bạn cứ hỏi nhé." },
];

/** A real question without an answer. 2 buttons with related questions go under it. */
const UNKNOWN: [Say, Say, Say] = [
  () => "I don't know that one, and I'd rather not guess. I can only see this request. Maybe one of these helps?",
  (r) => `Hmm, I can't answer that from here. All I have is ${whose(r)} request. I can help with these, though.`,
  () => "Not sure, sorry. I can't find that in this request, so I'd only be making it up. Want to try one of these?",
];
/** Clearly not about work: a lighter answer. Add words here to keep them away from the topics. */
const OFF_TOPIC = "weather|rain|raining|sunny|temperature|football|soccer|joke|jokes|song|movie|recipe|cook|lunch|dinner|coffee|bitcoin|president|capital|horoscope|poem|game|holiday|birthday|news";
const NOT_WORK: [Say, Say, Say] = [
  (r) => `I can't help with that one, sorry. I only see ${whose(r)} request, not the world outside. Want to try one of these?`,
  (r) => `That's outside what I can see. I'm better at ${whose(r)} request. How about one of these?`,
  () => "No idea, I'm afraid! I only know this request. These I can answer.",
];
const UNKNOWN_VI = "Mình không biết câu này và không muốn đoán. Mình chỉ thấy yêu cầu đang mở. Bạn thử một trong các câu này nhé?";
/** Typing that makes no sense: one short question back. */
const NONSENSE: [Say, Say, Say] = [
  (r) => `Sorry, I didn't catch that. What would you like to know about ${whose(r)} request?`,
  () => "I couldn't read that one. Can you say it another way?",
  () => "Hmm, that got a bit scrambled. What are you trying to find out?",
];

// ---------- 6. FOLLOW-UPS about the last answer ----------
// They also work inside a new question: "write a friendly reply in vietnamese".

const CHANGES: { ask: string[]; change: Partial<Pick<Memory, "tone" | "size" | "lang">> | "again" }[] = [
  { ask: ["simple|simpler|simplify|simply|easier|easy", "explain again|more|better", "eli5", "plain words|english", "like 5|five", "dont|didnt|not understand|get|follow", "confused|confusing", "de hieu"], change: { size: "simple" } },
  { ask: ["short|shorter|shorten|brief|briefer|concise", "too long", "make small|smaller", "less words|text", "tldr", "ngan gon"], change: { size: "short" } },
  { ask: ["friendly|friendlier|nicer|warmer|warm|kinder|softer|polite|politer|casual", "make nice", "than thien"], change: { tone: "friendly" } },
  { ask: ["say|saying|add|sound|more|be|with|start|and sorry", "apologise|apologize|apology|apologies|apologetic", "xin loi"], change: { tone: "sorry" } },
  { ask: ["formal|professional|neutral"], change: { tone: "plain" } },
  { ask: ["vietnamese|viet|vn", "translate", "tieng viet"], change: { lang: "vi" } },
  { ask: ["in|to|into|back english", "tieng anh"], change: { lang: "en" } },
  { ask: ["longer|details|detail|elaborate|expand", "tell|say more", "are you sure|certain|right", "really sure", "how do you know", "says who"], change: { size: "because" } },
  { ask: ["another|other|different version|one|way|wording", "try|say again", "rephrase|reword|rewrite", "one more"], change: "again" },
];
/** The small buttons under the newest answer. Each one is asked as it is, so it has to match a line above (or a topic). */
const FOLLOW_UPS = { reply: ["Friendlier", "Shorter", "In Vietnamese"], explanation: ["Simpler", "What do I tell them?"] };
/** The whole message is just this: "why?", "but why", "how come". */
const ONLY_WHY = ["why", "but", "how", "come", "so", "and", "ok", "not", "really", "is", "that", "tai", "sao", "vi"];

/** Said above a message when a follow-up changed it. */
const LEAD = {
  friendly: ["Sure, here's a warmer version.", "Here you go, a bit friendlier.", "Same facts, softer tone."],
  sorry: ["Here's one that starts with a sorry.", "Good call. This one says sorry first.", "This one owns up to the wait."],
  short: ["Here's the short one.", "Shorter, same message.", "Just the main point."],
  plain: ["Here's a more neutral version.", "Back to a plain tone.", "This one keeps it professional."],
  vi: "Đây là tin nhắn bằng tiếng Việt.", viFriendly: "Đây là bản tiếng Việt, giọng thân thiện hơn.", viSorry: "Đây là bản tiếng Việt có lời xin lỗi.", viShort: "Đây là bản tiếng Việt ngắn gọn.",
};
/** The follow-up would give the same text again. */
const ALREADY: Say = (r) => `I can't do much better than that without changing what it says. Want to look at something else on ${whose(r)} request?`;
const NOTHING_YET: Say = (r) => `Happy to, but I haven't told you anything yet. What would you like to know about ${whose(r)} request?`;

// ---------- 7. MATCHING ----------

/** What an answer was about, so the next question can build on it. */
export interface Memory {
  /** "word" = it explained a word, "line" = it explained highlighted text. */
  topic: TopicId | "word" | "line";
  /** Which of the 3 wordings. */
  take: 0 | 1 | 2;
  tone: Tone; size: Size; lang: Lang;
  /** The words it explained, or the highlighted text. */
  about?: string;
  /** Follow-up buttons already used on this answer, so they don't come back on its next version. */
  used?: string[];
}
export interface Past { question: string; text: string; reply?: string; memory?: Memory }
export interface Found {
  text: string;
  /** "Reply you can send". */
  reply?: string;
  /** Questions to show as buttons. */
  buttons?: string[];
  memory?: Memory;
}

/** Common words that aren't in any `ask` line, so "whats the weather" reads as a real question and "asdkjh qwe" doesn't. */
const COMMON = "the a an of for to in on at by with from about into over after before than then there here where when what which who whom whose how why is are was were be been being am do does did done have has had can could will would shall should may might must not no yes and or but if so because as it its he she they we you i me my mine your yours our ours their them his her him us this that these those some any all both each other another more most many much little few new old good bad big small long high low right left same own just only also very too now today tomorrow yesterday soon again always never ever still yet already please go going get getting got make made take took give gave see saw look come came know knew think thought want wanted need needed use used find found tell told ask asked work working try tried call feel leave keep let begin seem show hear play run move live believe hold bring happen write provide sit stand lose pay paid meet include set learn change lead understand watch follow stop create speak read spend grow open walk win offer remember love consider appear buy wait serve die send sent expect build stay fall cut reach kill remain name people man woman day time year way thing world life hand part place week company number point home water room mother area money story fact month lot study book eye job word business side kind head house service friend father power hour line end member law car city community team minute idea body info back parent face level office door health person art war history party result morning reason research girl boy food best better first last next email chat page website site phone screen button link order shop account ads ad campaign card bank invoice customer request problem issue message partner".split(" ");
/** Rewritten before matching: short forms and texting. */
const SHORT: Record<string, string> = {
  whats: "what is", whos: "who is", wheres: "where is", hows: "how is", whens: "when is", whys: "why is", thats: "that is", wat: "what", wut: "what", wht: "what", y: "why", u: "you", ur: "your", r: "are", pls: "please", plz: "please",
  im: "i am", ive: "i have", theyre: "they are", youre: "you are", dunno: "dont know", gonna: "going to", wanna: "want to", cuz: "because", customers: "customer", clients: "customer", client: "customer", cust: "customer", providers: "provider", msg: "message", msgs: "message", acc: "account", acct: "account", pmt: "payment", payments: "payment", mins: "minutes", hrs: "hours",
};

/** "Why CAN'T we…?" → ["why", "cant", "we"]. Accents go too, so Vietnamese works with or without them. */
export function words(text: string): string[] {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase()
    .replace(/['’`]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean)
    .flatMap((w) => (Object.hasOwn(SHORT, w) ? SHORT[w].split(" ") : [w]));
}

/** How many letters apart two words are. Two swapped neighbours count as one. */
function apart(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

const lineWords = (lines: string[]) => lines.flatMap((l) => l.split(/[ |]/));
const KNOWN = new Set<string>([
  ...COMMON, ...OFF_TOPIC.split("|"),
  ...Object.values(topics).flatMap((t) => lineWords(t.ask)), ...WORDS.flatMap((w) => lineWords(w.find)),
  ...TALK.flatMap((t) => lineWords(t.ask)), ...CHANGES.flatMap((c) => lineWords(c.ask)),
]);

/** Is this typed word meant to be `target`? A correct word is never bent into another one ("then" is not "when"). */
function same(typed: string, target: string): boolean {
  if (typed === target) return true;
  if (KNOWN.has(typed) || typed.length < 3 || target.length < 3) return false;
  const swapped = typed.length === target.length && [...typed].sort().join("") === [...target].sort().join("");
  if (typed[0] !== target[0] && !swapped) return false;
  const gap = apart(typed, target);
  if (target.length <= 3) return swapped && gap === 1;
  return gap <= (target.length >= 7 ? 2 : 1);
}

/** The best line in `ask`: how many of its words matched (0 = none of the lines fit). */
function score(typed: string[], ask: string[]): number {
  let best = 0;
  for (const line of ask) {
    const parts = line.split(" ");
    const used = new Set<number>();
    // Each part needs its own typed word, so one word never counts twice.
    const fits = parts.every((p) => {
      const i = typed.findIndex((t, n) => !used.has(n) && p.split("|").some((k) => same(t, k)));
      if (i >= 0) used.add(i);
      return i >= 0;
    });
    if (fits) best = Math.max(best, parts.length);
  }
  return best;
}

function bestTopic(typed: string[]): { id: TopicId; points: number } | null {
  let best: { id: TopicId; points: number } | null = null;
  for (const id of Object.keys(topics) as TopicId[]) {
    const points = score(typed, topics[id].ask);
    if (points > (best?.points ?? 0)) best = { id, points };
  }
  return best;
}

/** The entries of WORDS in this text, at most 2, in the order they appear in it. */
function wordsIn(typed: string[]): Word[] {
  const found: { word: Word; at: number }[] = [];
  const taken = new Set<number>();
  for (const word of WORDS) {
    for (const f of word.find) {
      const parts = f.split(" ");
      const at = typed.findIndex((_, i) => parts.every((p, k) => typed[i + k] !== undefined && !taken.has(i + k) && same(typed[i + k], p)));
      if (at < 0) continue;
      parts.forEach((_, k) => taken.add(at + k));
      found.push({ word, at });
      break;
    }
  }
  return found.sort((a, b) => a.at - b.at).slice(0, 2).map((f) => f.word);
}

const isMeaningQuestion = (typed: string[]) => score(typed, ["mean|means|meaning|meant|define|definition|explain|understand", "what is|are|does", "la gi", "nghia"]) > 0
  && !score(typed, ["why|when|who|where", "what up|with|side|see|say"]) && !score(typed, ["how long|much|many"]);
/** Questions made only of these words need the highlighted text to mean anything. */
const VAGUE = "what why is are was this that it explain mean means meaning about how come the does do here tell me help understand please can you i dont get la gi tai sao nghia in simple words vietnamese say".split(" ");
const VIETNAMESE = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const VI_WORDS = ["tai", "sao", "gi", "nao", "khach", "khong", "chao", "nhieu", "bao", "lam", "tien", "hoan", "thich", "nghia", "yeu", "cau", "ai", "giup", "khi", "loi", "tom", "tat", "vay", "cam", "on", "noi"];

const button = (r: R, id: TopicId): string => topicOf(r, id).button(r);
const topicOf = (r: R, id: TopicId): Topic => ({ ...topics[id], ...(r.solved ? {} : DEMO[r.id]?.[id]) });

/** The next of the 3 wordings for this topic on this request. */
function nextTake(past: Past[], topic: Memory["topic"], about?: string): 0 | 1 | 2 {
  const last = [...past].reverse().find((p) => p.memory?.topic === topic && p.memory.about === about)?.memory;
  return last ? (((last.take + 1) % 3) as 0 | 1 | 2) : 0;
}
/** The same for lines without a memory (small talk): the one after the line used last. */
function freshLine(r: R, past: Past[], says: [Say, Say, Say]): string {
  const texts = says.map((s) => s(r));
  const used = past.map((p) => texts.indexOf(p.text)).filter((i) => i >= 0);
  return texts[used.length ? (used[used.length - 1] + 1) % 3 : 0];
}

/** 2 related questions, not the ones just asked. */
function related(r: R, past: Past[]): string[] {
  const order: TopicId[] = r.solved ? ["soFar", "summary", "owner", "customer"] : r.appeal ? ["check", "tell", "why", "decide"] : ["check", "tell", "why", "soFar", "urgent"];
  const done = new Set(past.map((p) => p.memory?.topic));
  return [...order.filter((id) => !done.has(id)), ...order.filter((id) => done.has(id))].slice(0, 2).map((id) => button(r, id));
}

function pickMessage(m: Message, mem: Memory): string {
  const brief = mem.size === "short" || mem.size === "simple";
  if (mem.lang === "vi") return mem.tone === "friendly" ? m.viFriendly : mem.tone === "sorry" ? m.viSorry : brief ? m.viShort : m.vi;
  if (mem.tone !== "plain") return m[mem.tone];
  return brief ? m.short : m.plain[mem.take];
}

/** Turns a memory into the words on screen. `changed` = a follow-up asked for this version. */
function write(r: R, mem: Memory, changed = false): Found {
  const { tone, size, take } = mem;
  const vi = mem.lang === "vi";
  const brief = size === "simple" || size === "short";
  const done = (text: string, reply?: string): Found => ({ text: tidy(forMe(r, text)), reply: reply && tidy(forMe(r, reply)), memory: mem });
  const lead = vi ? (tone === "friendly" ? LEAD.viFriendly : tone === "sorry" ? LEAD.viSorry : brief ? LEAD.viShort : LEAD.vi) : tone !== "plain" ? LEAD[tone][take] : LEAD[brief ? "short" : "plain"][take];

  const t = topicOf(r, mem.topic === "word" || mem.topic === "line" ? "tell" : mem.topic);
  const explains = mem.topic === "word" || mem.topic === "line";
  // The answer is a message, so the follow-up changes the message itself.
  if (mem.topic === "tell" || (t.message && !explains && tone !== "plain")) {
    if (size === "because") return done(t.because(r));
    return done(vi || tone !== "plain" || brief || changed ? lead : t.say[take](r), pickMessage(t.message!(r), mem));
  }
  // "Friendlier" or "say sorry" after an explanation: a message for the customer, in that tone.
  if (tone !== "plain") return done(vi ? lead : `${lead} It's a message for ${who(r)}, based on what we know.`, pickMessage(topicOf(r, "tell").message!(r), mem));
  if (explains) return done(explain(r, mem));
  const text = vi ? (brief ? first(t.vi(r)) : t.vi(r)) : size === "full" ? t.say[take](r) : t[size](r);
  return done(text, t.message && (size === "full" || size === "short") ? pickMessage(t.message(r), mem) : undefined);
}
const tidy = (t: string) => t.replace(/[ \t]+/g, " ").replace(/ +([.,!?])(?=\s|$)/g, "$1").trim();

/** Explains words ("authorised"), or a highlighted line. */
function explain(r: R, mem: Memory): string {
  const about = mem.about ?? "";
  const brief = mem.size === "simple" || mem.size === "short";
  const line = mem.topic === "line" ? LINES[r.id]?.find((l) => about.toLowerCase().includes(l.has)) : undefined;
  if (line) return mem.lang === "vi" ? line.vi : brief ? line.simple : mem.size === "because" ? "The words are from the chat and the notes. The plain version is mine, so read the original line too." : line.say[mem.take];

  const found = mem.topic === "word" ? wordsIn(words(about)) : [];
  if (!found.length) return aboutLine(r, about, mem);
  const here = found.map((w) => w.here?.[r.id]).find(Boolean) ?? "";
  if (mem.lang === "vi") return found.map((w) => w.vi).join(" ");
  if (mem.size === "because") return `That's how the word is normally used with payments and support. ${here} If your team uses it differently, go with your team.`;
  if (found.length > 1) return brief ? found.map((w) => `${w.name}: ${low1(first(w.say[1]))}`).join(" ") : `${found.map((w) => first(w.say[mem.take === 2 ? 1 : mem.take])).join(" ")} ${here}`;
  return mem.size === "simple" ? found[0].say[2] : mem.size === "short" ? first(found[0].say[0]) : `${found[0].say[mem.take]} ${here}`;
}

/** A highlighted line without its own explanation: who said it, and what it comes down to. */
function aboutLine(r: R, text: string, mem: Memory): string {
  const vi = mem.lang === "vi";
  const plain = words(text).join(" ");
  const has = (whole: string) => plain.length > 2 && words(whole).join(" ").includes(plain);
  const c = card(r);
  if (r.email && text.toLowerCase().includes(r.email)) return vi ? `Đây là email của ${whoVi(r)}. Trả lời của bạn cũng sẽ được gửi đến đây.` : `That's ${whose(r)} email. ${r.emailTag === "verified" ? "“Verified” means it matches an account we know." : "We didn't find an account with it."} Your replies go there too, as well as to the chat.`;
  if (r.accountId && text.includes(r.accountId)) return vi ? `Đây là mã tài khoản của ${whoVi(r)}. Hãy gửi mã này khi bạn nhờ đội khác kiểm tra.` : `That's ${whose(r)} account ID. Give it to whoever you ask for help, so they can find the right account.`;
  if (r.partner && plain === words(r.partner).join(" ")) return vi ? `${r.partner} là đối tác của mình. ${WhoVi(r)} là khách của họ.` : `${r.partner} is the partner ${who(r)} belongs to. ${Who(r)} only knows that brand, so don't mention Ecomdy when you write to them.`;
  const note = r.notes.find((n) => has(n.text));
  const msg = r.messages.find((m) => has(m.text));
  const source = note ? `That's ${note.by === r.me ? "your" : `${note.by}'s`} internal note, so the customer can't see it.`
    : r.escalation && has(r.escalation.note) ? (r.escalation.by ? `That's the note ${r.escalation.by} left when ${r.partner} passed it to us.` : "That's there because the request came to us automatically.")
    : msg?.from === "customer" ? (r.solved ? `That's ${who(r)} asking about ${c.problem}.` : `That's ${who(r)} telling us about ${c.problem}.`)
    : r.appeal && has(r.appeal.explanation) ? `That's ${whose(r)} side of the story, from the appeal.`
    : r.appeal && has(r.appeal.blockReason) ? "That's the reason the account was blocked."
    : msg?.from === "chatbot" ? "That's the chatbot's answer, not something from a person."
    : msg ? `That's what ${person(r, msg.name, msg.company)} told ${who(r)}.` : "";
  const sourceVi = note ? `Đây là ghi chú nội bộ của ${note.by}, khách không thấy.` : msg?.from === "customer" ? `Đây là tin nhắn của ${whoVi(r)}.` : msg?.from === "chatbot" ? "Đây là câu trả lời của chatbot." : msg ? `Đây là tin nhắn của ${msg.name}.` : "";
  if (vi) return `${sourceVi} ${r.solved ? `Vấn đề là ${c.problemVi}, và đã được giải quyết.` : first(c.causeVi)}`;
  if (mem.size === "simple" || mem.size === "short") return r.solved ? "It's about a problem that's fixed now." : c.simple;
  if (mem.size === "because") return "I looked for that text in the chat and the notes, and matched it with the rest of the request.";
  const point = r.solved ? (msg?.from === "customer" ? "It's solved now." : `It was about ${c.problem}, and it's solved now.`) : r.appeal && has(r.appeal.blockReason) ? c.proof : c.cause;
  return [`${source} ${point}`, `${point} ${source}`, `Here's what matters in it. ${point} ${source}`][mem.take];
}

/** What to say about highlighted text: a word or two → explain them; a longer line → explain the line. */
function aboutQuote(r: R, quote: string): [Memory["topic"], string] {
  if (LINES[r.id]?.some((l) => quote.toLowerCase().includes(l.has))) return ["line", quote];
  const typed = words(quote);
  return [wordsIn(typed).length && typed.length <= 6 ? "word" : "line", quote];
}

/**
 * The answer to one question. `quote` = highlighted text; `past` = this request's chat so far, oldest first.
 * Order: follow-up → a word to explain → topic → highlighted text → small talk → doesn't know.
 */
export function findAnswer(r: R, question: string, quote: string | null, past: Past[]): Found {
  const typed = words(question);
  const last = [...past].reverse().find((p) => p.memory);
  const viTyped = VIETNAMESE.test(question) || typed.filter((w) => VI_WORDS.includes(w)).length >= 2;

  // "friendlier", "shorter", "in Vietnamese"… alone, or inside a new question.
  const changes = CHANGES.filter((c) => score(typed, c.ask) > 0);
  const again = changes.some((c) => c.change === "again");
  const change: Partial<Memory> = Object.assign({}, ...changes.map((c) => (c.change === "again" ? {} : c.change)));
  if (viTyped && !change.lang) change.lang = "vi";
  const start = (topic: Memory["topic"], about?: string): Found =>
    write(r, { topic, take: nextTake(past, topic, about), tone: "plain", size: "full", lang: "en", ...change, about });

  if (!typed.length) return quote ? start(...aboutQuote(r, quote)) : { text: freshLine(r, past, NONSENSE) };
  const offTopic = score(typed, [OFF_TOPIC]) > 0;
  const topic = offTopic ? null : bestTopic(typed);
  const asked = isMeaningQuestion(typed) ? wordsIn(typed) : [];
  const onlyWhy = typed.some((w) => ["why", "come", "sao"].some((k) => same(w, k))) && typed.every((w) => ONLY_WHY.some((k) => same(w, k)));

  // A follow-up about the last answer.
  const aboutLast = !topic || topic.points < 2 || (last?.memory && topic.id === last.memory.topic && topic.id !== "why") || (topic.id === "tell" && Boolean(last?.reply));
  if (!quote && !offTopic && (onlyWhy || (changes.length > 0 && !asked.length && aboutLast))) {
    if (!last?.memory) {
      if (!onlyWhy && !topic) return { text: NOTHING_YET(r), buttons: related(r, past) };
    } else {
      const before = last.memory;
      const next: Memory = onlyWhy ? { ...before, size: "because", tone: "plain" }
        : again ? { ...before, size: "full", take: ((before.take + 1) % 3) as 0 | 1 | 2, ...change }
        // A new size drops the old tone; a tone or a language is added to what was there. "Because" isn't a version to keep.
        : { ...before, size: before.size === "because" ? "full" : before.size, ...(change.size ? { tone: "plain" as const } : {}), ...change };
      next.used = [...(before.used ?? []), ...FOLLOW_UPS.reply.concat(FOLLOW_UPS.explanation).filter((label) => CHANGES.some((c) => changes.includes(c) && score(words(label), c.ask) > 0))];
      const found = write(r, next, true);
      const shown = [...past].reverse().find((p) => p.memory && p.text !== ALREADY(r)) ?? last;
      const repeats = found.reply ? found.reply === shown.reply : found.text === shown.text;
      return repeats ? { text: ALREADY(r), buttons: related(r, past), memory: before } : found;
    }
  }

  // "what does settled mean", or just "settled?"
  if (asked.length && (topic?.points ?? 0) <= 2) return start("word", asked.map((w) => w.find[0]).join(" "));
  const alone = quote ? [] : wordsIn(typed);
  if (alone.length === 1 && alone[0].find.some((f) => same(typed.join(" "), f))) return start("word", alone[0].find[0]);

  // "why?" or "what does this mean" with nothing highlighted: the request itself, or the last answer in simpler words.
  if (!quote && !offTopic && !topic && typed.every((w) => VAGUE.includes(w)) && typed.some((w) => ["why", "what", "explain", "sao", "gi"].includes(w))) {
    if (typed.includes("why") || typed.includes("sao")) return start("why");
    if (!last?.memory) return start("summary");
    const simpler = write(r, { ...last.memory, tone: "plain", size: "simple", ...change }, true);
    if (simpler.text !== last.text) return simpler;
  }

  // Highlighted text, and a question that needs it: "what does this mean", "why?", "explain".
  if (quote && !offTopic && (typed.every((w) => VAGUE.includes(w)) || !topic)) {
    if (score(typed, ["why", "how come", "tai sao"]) > 0) return start(score(words(quote), ["provider"]) && card(r).money ? "provider" : "why");
    return start(...aboutQuote(r, quote));
  }
  if (topic) return start(topic.id);

  const vi = change.lang === "vi";
  const talk = offTopic ? undefined : TALK.find((t) => score(typed, t.ask) > 0);
  if (talk) return { text: vi ? talk.vi(r) : freshLine(r, past, talk.say) };

  // Nothing fits. Real words = a real question; otherwise it's just keys.
  if (!vi && !typed.some((w) => KNOWN.has(w) && w.length > 1)) return { text: freshLine(r, past, NONSENSE) };
  return { text: vi ? UNKNOWN_VI : freshLine(r, past, offTopic ? NOT_WORK : UNKNOWN), buttons: related(r, past) };
}

/** The follow-up buttons for an answer: at most 3, only ones not used on it yet, and only if they'd really change it. */
export function followUps(r: R, question: string, answer: Found, past: Past[]): string[] {
  if (!answer.memory || answer.buttons) return []; // small talk, or it already has its own buttons
  const used = answer.memory.used ?? [];
  const chat = [...past, { question, ...answer }];
  return FOLLOW_UPS[answer.reply ? "reply" : "explanation"].filter((label) => {
    if (used.includes(label)) return false;
    const next = findAnswer(r, label, null, chat);
    if (next.buttons) return false; // "I can't do much better than that"
    if (label === "Simpler") return !next.reply;
    if (label === "Shorter") return Boolean(next.reply && next.reply.length < answer.reply!.length);
    return Boolean(next.reply);
  });
}
