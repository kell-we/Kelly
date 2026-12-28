/**
 * Inbox rules in one place: how a conversation from the api becomes a row on screen.
 * The api speaks "conversation"; the screen always says "Request".
 *
 * Admin statuses (design): Open → In progress → Waiting for customer → Escalated → Solved, plus Blocked.
 *   Open         = assigned, not started yet: it has an owner (auto-assign), nobody on that side has replied yet.
 *   In progress  = the owner's side has replied in the chat.
 *   (Only these two are worked out in src/admin, from lib/owners. The rest come from the api, unchanged.)
 *   Waiting      = team asked the customer something; the reply-time clock pauses.
 *   Escalated    = sent up and being handled there; owner shows as "Ecomdy team".
 *   Solved       = done; no reply due; sorted to the bottom.
 *   Blocked      = an account appeal waiting for a decision. Unblock and Keep block both end as Solved;
 *                  a small line under the pill says what happened to the account.
 * Appeals of blocks the other side placed are never shown (they go straight to that side).
 * Ecomdy Inbox (A7d): only Ecomdy's own customers, never a partner's request, and no appeals
 * (those go to Ecomdy Appeals). Tabs: Mine, Waiting, All.
 * Every request has an owner from the start (lib/owners), so there's no Unassigned tab and no self-assign.
 * Ecomdy Escalated (A7a/A7b): partner requests escalated to Ecomdy, Ecomdy's ONLY window into partner requests.
 * Ecomdy Appeals (A7e): appeals of blocks Ecomdy placed, on its own customers AND partner customers.
 * Privacy rule (Bel): Ecomdy sees a partner request only if it's escalated, or it's an appeal of a block Ecomdy placed.
 * "Late by" / "Due in" count working hours. The reply deadline comes from the request's urgency rule (lib/urgencyRules).
 * Lists sort by urgency (Urgent → Normal → Low), oldest first inside each group; late rows stay red in their group.
 */
import { hasStarted, ownerOf } from "./owners";
import type { AssignedBy } from "./requestInfo";
import { businessHoursBetween, clockText, dayText, dueDateText, fullDateText, lateByText, lateShortText, sameDay } from "./time";
import { lastRealReplyMessage, waitingSpans } from "./questions";
import { addBusinessHours } from "@shared/api";
import { APPEAL_DECIDE_HOURS, ruleReplyDue, urgencyOf, urgencyRank, type Urgency } from "./urgencyRules";
import type { AdminViewer, Agent, Appeal, Conversation, ID, InternalNote, Partner, Product, ReplyTimeTarget } from "@shared/types";

export type RequestStatus = "open" | "in_progress" | "waiting" | "escalated" | "solved" | "blocked";

export const statusLabel: Record<RequestStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting for customer",
  escalated: "Escalated",
  solved: "Solved",
  blocked: "Blocked",
};

/** Order for the Status dropdown. */
export const statusOrder: RequestStatus[] = ["open", "in_progress", "waiting", "escalated", "solved", "blocked"];

/**
 * "White Label" is an internal word: never show it as a product (Bel's rule).
 * The fake data still uses it, so the Inbox shows "—" and leaves it out of the Product filter.
 */
const HIDDEN_PRODUCT_NAMES = ["White Label"];
export const isShownProduct = (p: Product) => !HIDDEN_PRODUCT_NAMES.includes(p.name);

/** Requests started on the website without a product: "Website" in the Product column and filter. */
export const WEBSITE_PRODUCT: Product = { id: "website", name: "Website" };

export type TabId = "mine" | "waiting" | "escalated" | "appeals" | "all" | "open" | "solved";

export const tabs: { id: TabId; label: string; empty: string }[] = [
  { id: "mine", label: "Mine", empty: "Nothing is assigned to you right now." },
  { id: "waiting", label: "Waiting", empty: "No requests are waiting for a customer reply." },
  { id: "escalated", label: "Escalated", empty: "No escalated requests." },
  { id: "appeals", label: "Appeals", empty: "No appeals waiting for a decision." },
  { id: "all", label: "All", empty: "No requests yet. When the chatbot can't solve something, it shows up here." },
];

/** "All requests" (Ecomdy: Inbox + Escalated + Appeals in one list, opened from the Overview): the same two tabs as Escalated. */
export const combinedTabs: typeof tabs = [
  { id: "open", label: "Open", empty: "No open requests right now." },
  { id: "solved", label: "All solved", empty: "No solved requests yet." },
];

/** Ecomdy's own customers can't be escalated to Ecomdy, and its appeals have their own page. */
const ECOMDY_TABS: TabId[] = ["mine", "waiting", "all"];
export const tabsFor = (viewer: AdminViewer) => (viewer.side === "ecomdy" ? tabs.filter((t) => ECOMDY_TABS.includes(t.id)) : tabs);
export const isTabId = (v: string | null, viewer: AdminViewer): v is TabId => tabsFor(viewer).some((t) => t.id === v);

/** Statuses a side's Inbox can have (the Status dropdown). */
export const statusesFor = (viewer: AdminViewer): RequestStatus[] =>
  viewer.side === "ecomdy" ? ["open", "in_progress", "waiting", "solved"] : statusOrder;

/** Owner text for requests handled by the team above the partner. Allowed on partner screens (Bel, 7 Dec). */
export const ESCALATION_OWNER = "Ecomdy team";

/** Who owns it, for the Owner filter: an agent id, or "escalation" (the other team). */
export type OwnerKey = ID | "escalation";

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
  /** The owner on the viewer's side (lib/owners). null when the other side handles it ("Ecomdy team"). */
  ownerId: ID | null;
  /** How the owner got it, for the "Auto" tag. null when the other side handles it. */
  assignedBy: AssignedBy | null;
  ownerKey: OwnerKey;
  ownerLabel: string;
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
  /** This side asked the customer something and waits for the answer. An escalated request keeps its "Escalated" status, so it's not in `status`. */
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
 * Should this viewer see the request at all?
 * - A request only exists once the bot couldn't help.
 * - Appeals of blocks the other side placed go straight to that side (Bel's admin flow).
 */
export function isShownTo(viewer: AdminViewer, c: Conversation): boolean {
  if (c.status === "bot_answering") return false;
  // Ecomdy: its own customers, partner requests escalated to it (Escalated page),
  // and appeals of blocks Ecomdy placed, partner customers included (Appeals page, A7e).
  if (viewer.side === "ecomdy") return c.partnerId === null || isEscalatedToEcomdy(c) || isEcomdyAppeal(c);
  return !(c.appealId && c.handledBy !== viewer.side);
}

/** In this side's Inbox (rows, tab counts, the sidebar count). Ecomdy: own customers only, no appeals. */
export function inInbox(viewer: AdminViewer, c: Conversation): boolean {
  if (viewer.side === "ecomdy") return isShownTo(viewer, c) && c.partnerId === null && !c.appealId;
  return isShownTo(viewer, c);
}

/** A partner request that is with Ecomdy because it was escalated (by a person or automatically). Stays so once solved. */
export const isEscalatedToEcomdy = (c: Conversation) =>
  c.partnerId !== null && c.handledBy === "ecomdy" && c.escalation?.state === "escalated";

/** An appeal of a block Ecomdy placed (the api routes those to Ecomdy). Ecomdy decides it, on the Appeals page. */
export const isEcomdyAppeal = (c: Conversation) => c.appealId !== null && c.handledBy === "ecomdy";

/** Ecomdy's three lists. Each request belongs to exactly one, and opens under it. */
export type EcomdySection = "inbox" | "escalated" | "appeals";
export function ecomdySection(c: Conversation): EcomdySection {
  if (isEcomdyAppeal(c)) return "appeals";
  return c.partnerId !== null ? "escalated" : "inbox";
}

/** Where a request opens: Ecomdy opens appeals from Appeals and partner requests from Escalated. */
export function requestPath(viewer: AdminViewer, c: Conversation): string {
  if (viewer.side === "partner") return `/admin/requests/${c.id}`;
  const section = ecomdySection(c);
  return `/admin/ecomdy/${section === "inbox" ? "requests" : section}/${c.id}`;
}

export function requestStatus(c: Conversation): RequestStatus {
  if (c.status === "solved" || c.status === "closed") return "solved";
  // An appeal after "Ask for more info": waiting for the customer (not a decision; the decide-by clock pauses).
  if (c.appealId && c.status === "waiting_for_customer") return "waiting";
  if (c.appealId) return "blocked";
  // Both sides see "Escalated" (Bel): on Ecomdy's side the Owner shows who has it.
  if (isEscalatedToEcomdy(c)) return "escalated";
  if (c.status === "waiting_for_customer") return "waiting";
  // Only Open vs In progress is worked out here: the owner always exists, so it's "has the team started?".
  return hasStarted(c) ? "in_progress" : "open";
}

/** The owner's id when the viewer's side handles it; null when the other side does (never show their names). */
export function ownerIdFor(viewer: AdminViewer, c: Conversation): ID | null {
  return c.handledBy === viewer.side ? ownerOf(c).agentId : null;
}

function ownerKey(viewer: AdminViewer, c: Conversation): OwnerKey {
  return ownerIdFor(viewer, c) ?? "escalation";
}

function ownerLabel(viewer: AdminViewer, c: Conversation, team: Agent[]): string {
  // The other side is handling it: never show their staff names, just the team.
  const id = ownerIdFor(viewer, c);
  if (!id) return ESCALATION_OWNER;
  return team.find((a) => a.id === id)?.firstName ?? "Teammate";
}

/** The customer's first message (what they asked the bot). */
export const firstCustomerMessage = (c: Conversation) => c.messages.find((m) => m.from === "customer")?.text ?? "";

/** Short title; falls back to the customer's first message when the request has none. */
export const requestTitle = (c: Conversation) => c.title?.trim() || firstCustomerMessage(c) || "(No message)";

type RowData = {
  team: Agent[]; products: Product[];
  /** Not used any more: reply deadlines come from the urgency (Settings → Reply time per urgency). */
  targets?: ReplyTimeTarget[];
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
export function toRow(viewer: AdminViewer, c: Conversation, data: RowData): InboxRow {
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
        ownerId: ownerIdFor(viewer, c),
        assignedBy: c.handledBy === viewer.side ? ownerOf(c).assignedBy : null,
        ownerKey: ownerKey(viewer, c),
        ownerLabel: ownerLabel(viewer, c, data.team),
        isAppeal: c.appealId !== null,
        done: status === "solved",
        accountNote: accountNote(appeal),
        dueAt: due.dueAt ? new Date(due.dueAt) : null,
        overdue: due.overdue,
        veryLate: status !== "solved" && due.overdue && !!due.dueAt && businessHoursBetween(new Date(due.dueAt), new Date()) > VERY_LATE_HOURS,
        waiting: status === "waiting" || (c.handledBy === viewer.side && c.status === "waiting_for_customer"),
        // The reply stopped the clock: show when it went out instead of "Late by".
        repliedAt: !c.appealId && c.status === "team_replied" && lastRealReplyMessage(c) ? new Date(lastRealReplyMessage(c)!.sentAt) : null,
        urgency: urgencyOf(c).urgency,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
  };
}

/** Ecomdy's Inbox + Escalated + Appeals together: what its Overview counts and "All requests" lists. */
export const inCombined = (viewer: AdminViewer, c: Conversation) => inInbox(viewer, c) || isEscalatedToEcomdy(c) || isEcomdyAppeal(c);

export function toRows(viewer: AdminViewer, conversations: Conversation[], data: RowData, include = inInbox): InboxRow[] {
  return conversations
    .filter((c) => include(viewer, c))
    .map((c) => toRow(viewer, c, data));
}

/** Name on a staff message: a first name for your own team, the team name for the other side. */
export function staffName(viewer: AdminViewer, agentId: ID | undefined, team: Agent[]): string {
  const agent = team.find((a) => a.id === agentId);
  if (!agent) return ESCALATION_OWNER;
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
export function nextAction(viewer: AdminViewer, c: Conversation, team: Agent[], appeal?: Appeal | null): string {
  const status = requestStatus(c);
  if (appeal?.status === "kept_blocked") return `Done. The block stays, and the customer has the reason in ${hasEmail(c) ? "the chat + email" : "the chat"}.`;
  if (appeal?.status === "unblocked") return "Done. The account is unblocked, and the customer has been told.";
  if (c.handledBy !== viewer.side) {
    return c.appealId
      ? "Ecomdy decides this appeal. You can view it and add internal notes."
      : "Ecomdy's turn: they reply in the customer's chat. You can add internal notes.";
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
    case "escalated": return row.status === "escalated";
    case "appeals": return row.isAppeal && !row.done; // waiting for a decision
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
 * The one-line Reply due cell for tables (Inbox, Escalated, Overview, Split list): "Late · 13 days", "Due in 23m",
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

// ---------- Ecomdy Escalated (A7a / A7b) ----------

/** The "Why escalated" pill. Auto ones never name the partner admin the rule ran as. */
export type WhyEscalated = "auto" | "partner";
export const whyLabel: Record<WhyEscalated, string> = { auto: "Auto: late", partner: "Partner escalated" };
export const AUTO_ESCALATION_NOTE = "Auto: late"; // the note lib/store writes on auto-escalation
export const whyEscalated = (c: Conversation): WhyEscalated => (c.escalation?.note === AUTO_ESCALATION_NOTE ? "auto" : "partner");

/** Partner staff on Ecomdy's screens: "Hoa · Brightway Ads". Ecomdy's own staff: first name ("Linh (you)"). */
export function staffLabelForEcomdy(viewer: AdminViewer, agentId: ID | undefined, agents: Agent[], partners: Partner[]): string {
  const a = agents.find((x) => x.id === agentId);
  if (!a) return "Staff";
  if (a.team === "ecomdy") return a.id === viewer.agentId ? `${a.firstName} (you)` : a.firstName;
  return `${a.firstName} · ${partners.find((p) => p.id === a.partnerId)?.name ?? "Partner"}`;
}

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const joinNames = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/**
 * "What the partner tried", e.g. "Hoa replied once and added 1 note before escalating."
 * Counts the partner team's replies and notes up to the moment it was escalated.
 */
export function partnerTried(c: Conversation, notes: InternalNote[], agents: Agent[]): string {
  if (!c.escalation || whyEscalated(c) === "auto") return "Nobody on the partner team replied in time.";
  const at = c.escalation.at;
  const isPartner = (id: ID | undefined) => agents.some((a) => a.id === id && a.team === "partner");
  const replies = c.messages.filter((m) => m.from === "team" && isPartner(m.agentId) && m.sentAt <= at);
  const partnerNotes = notes.filter((n) => isPartner(n.agentId) && n.createdAt <= at);
  const name = (id: ID | undefined) => agents.find((a) => a.id === id)?.firstName ?? "Someone";
  const who = joinNames([...new Set([...replies.map((m) => m.agentId), ...partnerNotes.map((n) => n.agentId), c.escalation.agentId].map(name))]);
  const noteText = partnerNotes.length ? `added ${partnerNotes.length} note${partnerNotes.length === 1 ? "" : "s"}` : "";
  if (!replies.length) return `${who} didn't reply to the customer${noteText ? ` but ${noteText}` : ""} before escalating.`;
  return `${who} replied ${times(replies.length)}${noteText ? ` and ${noteText}` : ""} before escalating.`;
}
