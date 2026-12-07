/**
 * Inbox rules in one place: how a conversation from the api becomes a row on screen.
 * The api speaks "conversation"; the screen always says "Request".
 *
 * Admin statuses (design): Open → In progress → Waiting for customer → Escalated → Solved, plus Blocked.
 *   Open         = no owner.
 *   In progress  = has an owner.
 *   Waiting      = team asked the customer something; the reply-time clock pauses.
 *   Escalated    = sent up and being handled there; owner shows as "Ecomdy team".
 *   Solved       = done; no reply due; sorted to the bottom.
 *   Blocked      = an account appeal. After "Keep block" it stays Blocked but counts as done
 *                  (leaves Appeals and Mine, not in the sidebar count, sorted with Solved).
 */
import { canAct, replyDue } from "@shared/api";
import type { AdminViewer, Agent, Appeal, Conversation, ID, Product, ReplyTimeTarget } from "@shared/types";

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

export type TabId = "unassigned" | "mine" | "waiting" | "escalated" | "appeals" | "all";

export const tabs: { id: TabId; label: string; empty: string }[] = [
  { id: "unassigned", label: "Unassigned", empty: "No unassigned requests. Every request has an owner." },
  { id: "mine", label: "Mine", empty: "Nothing is assigned to you right now." },
  { id: "waiting", label: "Waiting", empty: "No requests are waiting for a customer reply." },
  { id: "escalated", label: "Escalated", empty: "No escalated requests." },
  { id: "appeals", label: "Appeals", empty: "No appeals waiting for a decision." },
  { id: "all", label: "All", empty: "No requests yet. When the chatbot can't solve something, it shows up here." },
];

export const isTabId = (v: string | null): v is TabId => tabs.some((t) => t.id === v);

/** Owner text for requests handled by the team above the partner. Allowed on partner screens (Bel, 7 Dec). */
export const ESCALATION_OWNER = "Ecomdy team";

/** Who owns it, for the Owner filter: an agent id, "none" (unassigned) or "escalation" (the other team). */
export type OwnerKey = ID | "none" | "escalation";

export interface InboxRow {
  id: ID;
  /** Short title; falls back to the customer's first message when the request has none. */
  title: string;
  email: string;
  emailVerified: boolean;
  productId: ID | null;
  productName: string;
  status: RequestStatus;
  assigneeId: ID | null;
  ownerKey: OwnerKey;
  ownerLabel: string;
  isAppeal: boolean;
  /** Nothing left to do: Solved, or an appeal that's been decided (Unblock / Keep block). */
  done: boolean;
  /** Only the team handling it can assign; Open rows only. */
  canAssign: boolean;
  dueAt: Date | null;
  overdue: boolean;
  updatedAt: string;
}

/** An appeal that's been decided (Unblock or Keep block). */
export const isDecided = (a: Appeal | null | undefined) => a?.status === "unblocked" || a?.status === "kept_blocked";

/** Pass the request's appeal (if any) so a kept block shows as Blocked, not Solved. */
export function requestStatus(c: Conversation, appeal?: Appeal | null): RequestStatus {
  if (appeal?.status === "kept_blocked") return "blocked";
  if (c.status === "solved" || c.status === "closed") return "solved";
  if (c.appealId) return "blocked";
  if (c.escalation?.state === "escalated" && c.handledBy === "ecomdy") return "escalated";
  if (c.status === "waiting_for_customer") return "waiting";
  return c.assigneeId ? "in_progress" : "open";
}

function ownerKey(viewer: AdminViewer, c: Conversation): OwnerKey {
  if (c.handledBy !== viewer.side) return "escalation";
  return c.assigneeId ?? "none";
}

function ownerLabel(viewer: AdminViewer, c: Conversation, team: Agent[]): string {
  // The other side is handling it: never show their staff names, just the team.
  if (c.handledBy !== viewer.side) return ESCALATION_OWNER;
  if (!c.assigneeId) return "—";
  return team.find((a) => a.id === c.assigneeId)?.firstName ?? "—";
}

/** The customer's first message (what they asked the bot). */
export const firstCustomerMessage = (c: Conversation) => c.messages.find((m) => m.from === "customer")?.text ?? "";

/** Short title; falls back to the customer's first message when the request has none. */
export const requestTitle = (c: Conversation) => c.title?.trim() || firstCustomerMessage(c) || "(No message)";

type RowData = {
  team: Agent[]; products: Product[]; targets: ReplyTimeTarget[];
  /** Appeals by id, so decided appeals show right. Missing = treated as not decided yet. */
  appeals?: Map<ID, Appeal>;
};

/** One request as the admin screens show it (status, owner, product, reply due). Pass it through withLocal() first. */
export function toRow(viewer: AdminViewer, c: Conversation, data: RowData): InboxRow {
  const appeal = c.appealId ? data.appeals?.get(c.appealId) : undefined;
  const status = requestStatus(c, appeal);
  const due = replyDue(c, data.targets);
  const product = data.products.find((p) => p.id === c.productId);
  return {
        id: c.id,
        title: requestTitle(c),
        email: c.customer.email,
        emailVerified: c.customer.knownAccount,
        productId: c.productId,
        productName: product && isShownProduct(product) ? product.name : "—",
        status,
        assigneeId: c.assigneeId,
        ownerKey: ownerKey(viewer, c),
        ownerLabel: ownerLabel(viewer, c, data.team),
        isAppeal: c.appealId !== null,
        done: status === "solved" || isDecided(appeal),
        canAssign: status === "open" && canAct(viewer, c),
        dueAt: due.dueAt ? new Date(due.dueAt) : null,
        overdue: due.overdue,
        updatedAt: c.updatedAt,
  };
}

export function toRows(viewer: AdminViewer, conversations: Conversation[], data: RowData): InboxRow[] {
  return conversations
    // A request only exists once the bot couldn't help.
    .filter((c) => c.status !== "bot_answering")
    .map((c) => toRow(viewer, c, data));
}

/** Name on a staff message: a first name for your own team, the team name for the other side. */
export function staffName(viewer: AdminViewer, agentId: ID | undefined, team: Agent[]): string {
  const agent = team.find((a) => a.id === agentId);
  if (!agent) return ESCALATION_OWNER;
  return agent.id === viewer.agentId ? `${agent.firstName} (you)` : agent.firstName;
}

/** "Next action" box on Request detail: whose turn it is, in one line. */
export function nextAction(viewer: AdminViewer, c: Conversation, team: Agent[], appeal?: Appeal | null): string {
  const status = requestStatus(c, appeal);
  if (appeal?.status === "kept_blocked") return "Done. The block stays, and the customer has the reason in the chat + email.";
  if (appeal?.status === "unblocked") return "Done. The account is unblocked, and the customer has been told.";
  if (c.handledBy !== viewer.side) {
    return c.appealId
      ? "Ecomdy decides this appeal. You can view it and add internal notes."
      : "Ecomdy's turn: they reply in the customer's chat. You can add internal notes.";
  }
  if (status === "solved") return "Done. Reopen it if the customer still needs help.";
  if (status === "open") return "Your turn: assign it to yourself, then reply to the customer.";
  if (status === "waiting") return "Customer's turn: waiting for their answer. The reply clock is paused.";
  const who = c.assigneeId === viewer.agentId ? "Your" : `${team.find((a) => a.id === c.assigneeId)?.firstName ?? "The owner"}'s`;
  if (status === "blocked") return `${who} turn: decide this appeal (Unblock or Keep block).`;
  if (c.status === "team_replied") return "Customer's turn: waiting to hear if the reply solved it.";
  return `${who} turn: reply to the customer.`;
}

export function inTab(row: InboxRow, tab: TabId, myId: ID): boolean {
  switch (tab) {
    case "unassigned": return row.status === "open";
    case "mine": return row.assigneeId === myId && !row.done;
    case "waiting": return row.status === "waiting";
    case "escalated": return row.status === "escalated";
    case "appeals": return row.isAppeal && !row.done; // waiting for a decision
    case "all": return true;
  }
}

export type SortId = "due" | "newest" | "oldest";

/** Sort dropdown options + the line under the table. Solved always stays at the bottom. */
export const sorts: { id: SortId; label: string; note: string }[] = [
  { id: "due", label: "Reply deadline", note: "Sorted by reply deadline · Late first" },
  { id: "newest", label: "Newest activity", note: "Sorted by newest activity" },
  { id: "oldest", label: "Oldest activity", note: "Sorted by oldest activity" },
];

export const isSortId = (v: string | null): v is SortId => sorts.some((x) => x.id === v);

/** Late first (most late on top), then soonest due, then no due time, then Solved at the bottom. */
export function byReplyDue(a: InboxRow, b: InboxRow): number {
  const rank = (r: InboxRow) => (r.done ? 3 : !r.dueAt ? 2 : r.overdue ? 0 : 1);
  const diff = rank(a) - rank(b);
  if (diff !== 0) return diff;
  if (a.dueAt && b.dueAt) return a.dueAt.getTime() - b.dueAt.getTime();
  return b.updatedAt.localeCompare(a.updatedAt);
}

export function sortRows(rows: InboxRow[], sort: SortId): InboxRow[] {
  if (sort === "due") return [...rows].sort(byReplyDue);
  const solvedLast = (r: InboxRow) => (r.done ? 1 : 0);
  return [...rows].sort((a, b) =>
    solvedLast(a) - solvedLast(b) ||
    (sort === "newest" ? b.updatedAt.localeCompare(a.updatedAt) : a.updatedAt.localeCompare(b.updatedAt)),
  );
}

/** Requests still needing work (the count next to Inbox in the sidebar). */
export const isOpenWork = (r: InboxRow) => !r.done;

function span(ms: number): string {
  const mins = Math.max(1, Math.round(Math.abs(ms) / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

/** "Late by 3h", "Due in 2h", "Paused" (waiting for the customer) or "—". */
export function replyDueText(row: InboxRow, now: Date = new Date()): string {
  if (!row.dueAt) return row.status === "waiting" ? "Paused" : "—";
  const ms = row.dueAt.getTime() - now.getTime();
  return row.overdue ? `Late by ${span(ms)}` : `Due in ${span(ms)}`;
}
