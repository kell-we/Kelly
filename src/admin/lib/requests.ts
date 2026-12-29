/**
 * Inbox rules in one place: how a conversation from the api becomes a row on screen.
 * The api speaks "conversation"; the screen always says "Request".
 *
 * Admin statuses (design): Open → In progress → Waiting for customer → Solved, plus Blocked.
 *   Open         = assigned, not started yet: it has an owner (auto-assign), nobody has replied yet.
 *   In progress  = someone on the team has replied in the chat.
 *   (Only these two are worked out in src/admin, from lib/owners. The rest come from the api, unchanged.)
 *   Waiting      = team asked the customer something; the reply-time clock pauses.
 *   Escalated    = a partner sent it to Ecomdy. Only the partner sees this status (they can read it, not act on it);
 *                  Ecomdy sees its real status plus an "Escalated" label.
 *   Solved       = done; no reply due; sorted to the bottom.
 *   Blocked      = an account appeal waiting for a decision. Unblock and Keep block both end as Solved;
 *                  a small line under the pill says what happened to the account.
 * Who sees what: a partner sees its own company's requests, never an appeal of a block Ecomdy placed (Ecomdy decides
 * those). Ecomdy sees its own customers' requests, partner requests that were escalated, and appeals of its own blocks.
 * The api enforces the company part; isShown() adds the appeals part. Ecomdy staff names never show to a partner.
 * Inbox: all of those except appeals (they have their own page).
 * Tabs: Mine, Waiting, Escalated, All. Every request has an owner from the start (lib/owners), so there's no Unassigned tab.
 * "Late by" / "Due in" count working hours. The reply deadline comes from the request's urgency rule (lib/urgencyRules).
 * Lists sort by urgency (Urgent → Normal → Low), oldest first inside each group; late rows stay red in their group.
 */
import { hasStarted, ownerOf } from "./owners";
import type { AssignedBy } from "./requestInfo";
import { businessHoursBetween, clockText, dayText, dueDateText, fullDateText, lateByText, lateShortText, sameDay } from "./time";
import { lastRealReplyMessage, waitingSpans } from "./questions";
import { addBusinessHours } from "@shared/api";
import { BASE_PATH, me, type Viewer } from "./me";
import { lateLimitText, getRules } from "./settings";
import { APPEAL_DECIDE_HOURS, ruleReplyDue, urgencyOf, urgencyRank, type Urgency } from "./urgencyRules";
import type { Agent, Appeal, Conversation, ID, Partner, Product } from "@shared/types";

export type RequestStatus = "open" | "in_progress" | "waiting" | "escalated" | "solved" | "blocked";

export const statusLabel: Record<RequestStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting for customer",
  escalated: "Escalated",
  solved: "Solved",
  blocked: "Blocked",
};

/** The Status dropdown, in order. The Inbox has no appeals, so no Blocked. */
export const statusOrder = (): RequestStatus[] =>
  me.side === "partner" ? ["open", "in_progress", "waiting", "escalated", "solved"] : ["open", "in_progress", "waiting", "solved"];

/**
 * "White Label" is an internal word: never show it as a product (Bel's rule).
 * The fake data still uses it, so the Inbox shows "—" and leaves it out of the Product filter.
 */
const HIDDEN_PRODUCT_NAMES = ["White Label"];
export const isShownProduct = (p: Product) => !HIDDEN_PRODUCT_NAMES.includes(p.name);

/** Requests started on the website without a product: "Website" in the Product column and filter. */
export const WEBSITE_PRODUCT: Product = { id: "website", name: "Website" };

export type TabId = "mine" | "waiting" | "escalated" | "all" | "open" | "solved";

export const tabs: { id: TabId; label: string; empty: string }[] = [
  { id: "mine", label: "Mine", empty: "Nothing is assigned to you right now." },
  { id: "waiting", label: "Waiting", empty: "No requests are waiting for a customer reply." },
  { id: "escalated", label: "Escalated", empty: "No escalated requests right now." },
  { id: "all", label: "All", empty: "No requests yet. When the chatbot can't solve something, it shows up here." },
];

/** "All requests" (Inbox + Appeals in one list, opened from the Overview). */
export const combinedTabs: typeof tabs = [
  { id: "open", label: "Open", empty: "No open requests right now." },
  { id: "solved", label: "All solved", empty: "No solved requests yet." },
];

export const isTabId = (v: string | null): v is TabId => tabs.some((t) => t.id === v);

export interface InboxRow {
  id: ID;
  /** Short title; falls back to the customer's first message when the request has none. */
  title: string;
  email: string;
  emailVerified: boolean;
  productId: ID | null;
  /** For the Product filter: the product id, or "website" for website requests without a product. */
  productKey: ID | null;
  productName: string;
  status: RequestStatus;
  /** lib/owners. null = nobody the viewer may see: Ecomdy handles a partner's request, or the partner has no one active. */
  ownerId: ID | null;
  /** How the owner got it, for the "Reassigned" tag. */
  assignedBy: AssignedBy;
  ownerLabel: string;
  /** A partner's request that is with Ecomdy now, because it was escalated. */
  escalated: boolean;
  /** The other team handles it now, so the viewer can only read it: a partner's request or appeal that is with Ecomdy. */
  readOnly: boolean;
  isAppeal: boolean;
  /** Nothing left to do (Solved). */
  done: boolean;
  /** Under the Solved pill of a decided appeal: "Account unblocked" / "Account stays blocked". */
  accountNote: string | null;
  dueAt: Date | null;
  overdue: boolean;
  /**
   * More than 1 working day (VERY_LATE_HOURS) past its reply / decide-by time, and not solved.
   * Shows a strong red "Very late" badge and sorts above everything else, whatever the sort.
   */
  veryLate: boolean;
  /** The team asked the customer something and waits for the answer (an appeal too). */
  waiting: boolean;
  /** When the team's latest real reply went out, while it waits on the customer ("Replied 14:05"). null otherwise. */
  repliedAt: Date | null;
  /** From the urgency rule it matched (or a hand change on Request detail). */
  urgency: Urgency;
  createdAt: string;
  updatedAt: string;
}

/** An appeal that's been decided (Unblock or Keep block). */
export const isDecided = (a: Appeal | null | undefined) => a?.status === "unblocked" || a?.status === "kept_blocked";

/** What happened to the account once an appeal is decided (shown under the Solved pill). */
export function accountNote(appeal: Appeal | null | undefined): string | null {
  if (appeal?.status === "unblocked") return "Account unblocked";
  if (appeal?.status === "kept_blocked") return "Account stays blocked";
  return null;
}

/**
 * May the signed-in person see it at all? On top of the api's own check:
 * - a request only exists once the chatbot couldn't help;
 * - a partner never sees an appeal of a block Ecomdy placed. One of its own that moved to Ecomdy (the partner had
 *   nobody active) stays with Ecomdy: the partner can read it, and nothing else.
 */
export const isShown = (c: Conversation) =>
  c.status !== "bot_answering" && !(me.side === "partner" && c.appealId !== null && c.handledBy === "ecomdy" && !isEscalated(c));
export const isAppeal = (c: Conversation) => c.appealId !== null;
/** In the Inbox (rows, tab counts, the sidebar count). */
export const inInbox = (c: Conversation) => isShown(c) && !isAppeal(c);

/** Each request belongs to one list, and opens under it. */
export type Section = "inbox" | "appeals";
export const sectionOf = (c: Conversation): Section => (isAppeal(c) ? "appeals" : "inbox");
export const requestPath = (c: Conversation) => `${BASE_PATH}/${isAppeal(c) ? "appeals" : "requests"}/${c.id}`;

// ---------- Escalated to Ecomdy ----------

/** A partner's request that is with Ecomdy because it was escalated (by a person or automatically). Stays so once solved. */
export const isEscalated = (c: Conversation) =>
  c.partnerId !== null && c.handledBy === "ecomdy" && c.escalation?.state === "escalated";
/** Ecomdy sent it back, and the partner has it again. */
export const isSentBack = (c: Conversation) => c.handledBy === "partner" && c.escalation?.state === "sent_back";

/** The notes lib/store writes when nobody pressed Escalate. */
export const AUTO_LATE_NOTE = "Auto: late";
export const NO_PARTNER_NOTE = "No active partner account";
export const isAutoEscalated = (c: Conversation) => c.escalation?.note === AUTO_LATE_NOTE || c.escalation?.note === NO_PARTNER_NOTE;
/** The escalation note as people read it. */
export const escalationNote = (c: Conversation) =>
  c.escalation?.note === AUTO_LATE_NOTE ? `Escalated automatically: more than ${lateLimitText(getRules().autoEscalateHours)} late` : c.escalation?.note ?? "";

/** What a partner sees instead of Ecomdy staff names. */
export const ECOMDY_TEAM = "Ecomdy";

export function requestStatus(c: Conversation): RequestStatus {
  if (c.status === "solved" || c.status === "closed") return "solved";
  // An appeal after "Ask for more info": waiting for the customer (not a decision; the decide-by clock pauses).
  if (c.appealId && c.status === "waiting_for_customer") return "waiting";
  if (c.appealId) return "blocked";
  if (me.side === "partner" && isEscalated(c)) return "escalated";
  if (c.status === "waiting_for_customer") return "waiting";
  // Only Open vs In progress is worked out here: the owner always exists, so it's "has the team started?".
  return hasStarted(c) ? "in_progress" : "open";
}

/** The customer's first message (what they asked the bot). */
export const firstCustomerMessage = (c: Conversation) => c.messages.find((m) => m.from === "customer")?.text ?? "";

/** Short title; falls back to the customer's first message when the request has none. */
export const requestTitle = (c: Conversation) => c.title?.trim() || firstCustomerMessage(c) || "(No message)";

type RowData = {
  team: Agent[]; products: Product[];
  /** Appeals by id, so decided appeals show right. Missing = treated as not decided yet. */
  appeals?: Map<ID, Appeal>;
};

/**
 * Appeals' own "Decide by": APPEAL_DECIDE_HOURS working hours after the appeal was sent (the request's created time
 * if the appeal isn't loaded). Not from the urgency. None once it's decided or solved.
 * Paused while waiting for the customer ("Ask for more info"): none while it waits, and afterwards the working hours
 * spent waiting are added back, so the team gets them back.
 */
export function appealDecideBy(c: Conversation, appeal: Appeal | undefined, now: Date = new Date()): { dueAt: string | null; overdue: boolean } {
  if (c.status === "solved" || c.status === "closed" || (appeal && (appeal.status === "unblocked" || appeal.status === "kept_blocked"))) return { dueAt: null, overdue: false };
  if (c.status === "waiting_for_customer") return { dueAt: null, overdue: false };
  const sent = appeal?.sentAt ?? c.createdAt;
  const pausedHours = waitingSpans(c, sent, now).reduce((h, [from, to]) => h + businessHoursBetween(from, to), 0);
  const due = addBusinessHours(sent, APPEAL_DECIDE_HOURS + pausedHours);
  return { dueAt: due.toISOString(), overdue: due.getTime() < now.getTime() };
}

/** "Very late": more than 1 working day (8 working hours) past the reply / decide-by time. */
export const VERY_LATE_HOURS = 8;

/** "Late by" is bold red on every late row, whatever the urgency (Bel, 24 Dec: late must never look grey). */
export const redLate = (row: Pick<InboxRow, "overdue" | "done">) => row.overdue && !row.done;

/** One request as the admin screens show it (status, owner, product, reply due). Pass it through withLocal() first. */
export function toRow(c: Conversation, data: RowData): InboxRow {
  const owner = c.handledBy === me.side ? ownerOf(c) : null; // the other team's owner is their business
  const appeal = c.appealId ? data.appeals?.get(c.appealId) : undefined;
  const status = requestStatus(c);
  const due = c.appealId ? appealDecideBy(c, appeal) : ruleReplyDue(c);
  const product = data.products.find((p) => p.id === c.productId);
  const website = !c.productId && c.entry === "website";
  return {
        id: c.id,
        title: requestTitle(c),
        email: customerEmail(c) ?? "",
        emailVerified: c.customer.knownAccount,
        productId: c.productId,
        productKey: c.productId ?? (website ? WEBSITE_PRODUCT.id : null),
        productName: website ? WEBSITE_PRODUCT.name : product && isShownProduct(product) ? product.name : "—",
        status,
        ownerId: owner?.agentId || null,
        assignedBy: owner?.assignedBy ?? "auto",
        ownerLabel: owner ? data.team.find((a) => a.id === owner.agentId)?.firstName ?? "Teammate" : ECOMDY_TEAM,
        escalated: isEscalated(c),
        readOnly: c.handledBy !== me.side,
        isAppeal: isAppeal(c),
        done: status === "solved",
        accountNote: accountNote(appeal),
        dueAt: due.dueAt ? new Date(due.dueAt) : null,
        overdue: due.overdue,
        veryLate: status !== "solved" && due.overdue && !!due.dueAt && businessHoursBetween(new Date(due.dueAt), new Date()) > VERY_LATE_HOURS,
        waiting: status === "waiting",
        // The reply stopped the clock: show when it went out instead of "Late by".
        repliedAt: !c.appealId && c.status === "team_replied" && lastRealReplyMessage(c) ? new Date(lastRealReplyMessage(c)!.sentAt) : null,
        urgency: urgencyOf(c).urgency,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
  };
}

export function toRows(conversations: Conversation[], data: RowData, include = inInbox): InboxRow[] {
  return conversations.filter(include).map((c) => toRow(c, data));
}

/**
 * Name on a staff message: "Linh (you)" or a first name. People who left keep their name.
 * A partner sees "Ecomdy" for Ecomdy staff. Ecomdy sees which partner someone is from (`partners`): "Hoa · Brightway Ads".
 */
export function staffName(viewer: Viewer, agentId: ID | undefined, team: Agent[], partners: Partner[] = []): string {
  const agent = team.find((a) => a.id === agentId);
  if (viewer.side === "partner" && agent?.partnerId !== viewer.partnerId) return ECOMDY_TEAM;
  if (!agent) return "Partner staff"; // the lists only load your own team
  const company = viewer.side === "ecomdy" && partners.find((p) => p.id === agent.partnerId)?.name;
  if (company) return `${agent.firstName} · ${company}`;
  return agent.id === viewer.agentId ? `${agent.firstName} (you)` : agent.firstName;
}

// ---------- Customer email (optional) ----------

/** Email is optional: a customer can talk to the chatbot without giving one (empty email = none given). */
/**
 * The customer's email, trimmed and lower-case, or null when they gave none. "", null and undefined all mean
 * "no email". Every email check in the admin goes through this one.
 */
export const customerEmail = (c: Pick<Conversation, "customer">): string | null => {
  const e = (c.customer?.email ?? "").trim().toLowerCase();
  return e === "" ? null : e;
};
export const hasEmail = (c: Pick<Conversation, "customer">) => customerEmail(c) !== null;

/** The account ID ("AC-10284"), trimmed, or null. */
const customerAccount = (c: Pick<Conversation, "customer">): string | null => (c.customer?.accountId ?? "").trim() || null;

/**
 * Same customer? Never on an empty email: guests with no email would all match each other (Kelly's privacy bug).
 * Both have an email: compare emails. Otherwise compare account IDs when both have one. Nothing to compare: not the same.
 */
export function sameCustomer(a: Pick<Conversation, "customer">, b: Pick<Conversation, "customer">): boolean {
  const ea = customerEmail(a), eb = customerEmail(b);
  if (ea && eb) return ea === eb;
  const aa = customerAccount(a), ab = customerAccount(b);
  return aa !== null && aa === ab;
}

/** The email tag: "verified" (matches an account), "not_found" (no account with it) or "none" (no email given). */
export type EmailState = "verified" | "not_found" | "none";
export const emailState = (c: Pick<Conversation, "customer">): EmailState =>
  !hasEmail(c) ? "none" : c.customer.knownAccount ? "verified" : "not_found";

/** Where a reply goes: "the customer's chat + email", or just "the customer's chat" when they gave no email. */
export const sendsTo = (c: Pick<Conversation, "customer">) => (hasEmail(c) ? "the customer's chat + email" : "the customer's chat");

/** "Next action" box on Request detail: whose turn it is, in one line. */
export function nextAction(viewer: Viewer, c: Conversation, team: Agent[], appeal?: Appeal | null): string {
  const status = requestStatus(c);
  if (appeal?.status === "kept_blocked") return `Done. The block stays, and the customer has the reason in ${hasEmail(c) ? "the chat + email" : "the chat"}.`;
  if (appeal?.status === "unblocked") return "Done. The account is unblocked, and the customer has been told.";
  if (c.handledBy !== viewer.side) {
    if (c.appealId) return "Ecomdy's turn: they decide this appeal. You can read it here.";
    return status === "solved" ? "Done. Ecomdy solved it. If the customer says it isn't solved, it goes back to Ecomdy."
      : "Ecomdy's turn: they reply in the customer's chat. You can read it and add internal notes.";
  }
  if (status === "solved") return "Done. If the customer says it isn't solved, it comes back to you.";
  if (c.appealId && c.status === "waiting_for_customer") return "Customer's turn: waiting for the extra info you asked for. The decide-by clock is paused. You can still Unblock or Keep block.";
  if (status === "waiting" || c.status === "waiting_for_customer") return "Customer's turn: waiting for their answer. The reply clock is paused.";
  // Every request has an owner (auto-assign), so it's always someone's turn.
  const owner = ownerOf(c).agentId;
  const who = owner === viewer.agentId ? "Your" : `${team.find((a) => a.id === owner)?.firstName ?? "The owner"}'s`;
  if (status === "blocked") return `${who} turn: decide this appeal (Unblock, Keep block, or Ask for more info).`;
  if (c.status === "team_replied") return "Reply sent. Solve it when the customer confirms it's fixed.";
  return `${who} turn: reply to the customer.`;
}

export function inTab(row: InboxRow, tab: TabId, myId: ID): boolean {
  switch (tab) {
    case "mine": return row.ownerId === myId && !row.done;
    case "waiting": return row.status === "waiting";
    case "escalated": return row.escalated && !row.done;
    case "all": return true;
    case "open": return !row.done;
    case "solved": return row.done;
  }
}

export type SortId = "urgency" | "due" | "newest" | "oldest";

/** Sort dropdown options + the line under the table. Solved always stays at the bottom. Default: urgency. */
export const sorts: { id: SortId; label: string; note: string }[] = [
  { id: "urgency", label: "Urgency", note: "Sorted by urgency · Oldest first in each group" },
  { id: "due", label: "Reply deadline", note: "Sorted by reply deadline · Late first" },
  { id: "newest", label: "Newest activity", note: "Sorted by newest activity" },
  { id: "oldest", label: "Oldest activity", note: "Sorted by oldest activity" },
];

export const isSortId = (v: string | null): v is SortId => sorts.some((x) => x.id === v);

/**
 * Very late on top (whatever the sort), most late first; Solved at the bottom. The earlier the due time, the later
 * the request (working hours only grow with time), so comparing due times orders them by how late they are.
 */
const veryLateFirst = (a: InboxRow, b: InboxRow) =>
  Number(a.done) - Number(b.done)
  || Number(b.veryLate) - Number(a.veryLate)
  || (a.veryLate && b.veryLate && a.dueAt && b.dueAt ? a.dueAt.getTime() - b.dueAt.getTime() : 0);

/** Late first (most late on top), then soonest due, then no due time, then Solved at the bottom. */
export function byReplyDue(a: InboxRow, b: InboxRow): number {
  const first = veryLateFirst(a, b);
  if (first !== 0) return first;
  const rank = (r: InboxRow) => (r.done ? 3 : !r.dueAt ? 2 : r.overdue ? 0 : 1);
  const diff = rank(a) - rank(b);
  if (diff !== 0) return diff;
  if (a.dueAt && b.dueAt) return a.dueAt.getTime() - b.dueAt.getTime();
  return b.updatedAt.localeCompare(a.updatedAt);
}

/** Very late first, then Urgent → Normal → Low, oldest first inside each group, Solved at the bottom. Other late rows stay in their group. */
export function byUrgency(a: InboxRow, b: InboxRow): number {
  return veryLateFirst(a, b)
    || urgencyRank[a.urgency] - urgencyRank[b.urgency]
    || a.createdAt.localeCompare(b.createdAt);
}

export function sortRows(rows: InboxRow[], sort: SortId): InboxRow[] {
  if (sort === "urgency") return [...rows].sort(byUrgency);
  if (sort === "due") return [...rows].sort(byReplyDue);
  return [...rows].sort((a, b) =>
    veryLateFirst(a, b) ||
    (sort === "newest" ? b.updatedAt.localeCompare(a.updatedAt) : a.updatedAt.localeCompare(b.updatedAt)),
  );
}

/** Requests still needing work (the count next to Inbox in the sidebar). */
export const isOpenWork = (r: InboxRow) => !r.done;

/** Working hours as "45m" or "3h" (no days: a working day is 8 h, so "1d" would mislead). */
function workSpan(hours: number): string {
  const minutes = Math.max(1, Math.round(hours * 60));
  if (minutes < 60) return `${minutes}m`; // 59.6 min shows as "1h", not "60m"
  if (hours < 1) return "1h";
  return `${Math.floor(hours)}h`;
}

/** "Replied 3:54 PM" today, "Replied 15 Dec, 3:54 PM" on another day (the admin clock, UTC+7: lib/time). */
export function repliedText(at: Date, now: Date = new Date()): string {
  return `Replied ${sameDay(at, now) ? clockText(at) : dueDateText(at)}`;
}

/**
 * "Late by 3h", "Due in 2h" (working hours), "Late by 4 working days" (from 8 working hours late: lib/time
 * lateByText, the same text as Appeals), "Replied 3:54 PM" (the reply stopped the clock), "Paused" (waiting for
 * the customer) or "—".
 */
export function replyDueText(row: InboxRow, now: Date = new Date()): string {
  if (row.repliedAt) return repliedText(row.repliedAt, now);
  if (!row.dueAt) return row.status === "waiting" ? "Paused" : "—";
  if (row.overdue) return lateByText(row.dueAt, now);
  return `Due in ${workSpan(businessHoursBetween(now, row.dueAt))}`;
}

/**
 * The one-line Reply due cell for tables (Inbox, Overview, Split list): "Late · 13 days", "Due in 23m",
 * "Replied 11:35 AM" (today) / "Replied 24 Dec" (earlier), "Paused". `full` is the tooltip: "Late by 13 working days".
 */
export function replyDueCell(row: InboxRow, now: Date = new Date()): { text: string; full?: string } {
  if (row.repliedAt) {
    return { text: `Replied ${sameDay(row.repliedAt, now) ? clockText(row.repliedAt) : dayText(row.repliedAt)}`, full: `Replied ${fullDateText(row.repliedAt)}` };
  }
  if (!row.dueAt) return { text: row.status === "waiting" ? "Paused" : "—", full: row.status === "waiting" ? "Waiting for the customer: the reply clock is paused." : undefined };
  if (row.overdue) return { text: lateShortText(row.dueAt, now), full: `${lateByText(row.dueAt, now)} (due ${fullDateText(row.dueAt)})` };
  return { text: replyDueText(row, now), full: `Due ${fullDateText(row.dueAt)}` };
}
