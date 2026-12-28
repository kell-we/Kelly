import { clockText, dueDateText, fullDateText, lateByText, sameDay } from "../lib/time";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { Button, ChatLog } from "@shared/components";
import { api, canAct, NotFoundError } from "../lib/adminApi";
import type {
  AccountBlock, Agent, Appeal, Conversation, ID, InternalNote, Message, Partner, Product, ReplyTimeTarget, SavedReply,
} from "@shared/types";
import { AppealCard } from "../components/AppealCard";
import { SendBackModal } from "../components/SendBackModal";
import { OwnerName } from "../components/OwnerName";
import { Properties } from "../components/Properties";
import { icons } from "../components/icons";
import { under, useRequestActions } from "../components/RequestActions";
import { WorkButton } from "../components/WorkButton";
import { can, sendReply } from "../lib/actions";
import { addRecent } from "../lib/search";
import { KEYS, usePageCommands, useShortcuts, type Command } from "../lib/keys";
import { ownerOf } from "../lib/owners";
import { UrgencyPill } from "../components/UrgencyPill";
import { urgencyLabel, urgencyOf } from "../lib/urgencyRules";
import { WhyPill } from "../components/WhyPill";
import { Modal } from "../components/Modal";
import { ReplyBox } from "../components/ReplyBox";
import { StatusPill } from "../components/StatusPill";
import { activityFrom, addActivity } from "../lib/activity";
import { chatEvents, type ChatEvent } from "../lib/chatEvents";
import { library } from "../lib/library";
import { getRules, lateLimitText, mayEscalate } from "../lib/settings";
import { basePath, inboxPath, me } from "../lib/me";
import {
  ESCALATION_OWNER, accountNote, ecomdySection, emailState, sameCustomer, sendsTo, firstCustomerMessage, isDecided, isShownTo, nextAction, partnerTried, redLate, replyDueText, requestPath, requestStatus,
  requestTitle, staffLabelForEcomdy, staffName, toRow, whyEscalated,
} from "../lib/requests";
import { AUTO_LATE_NOTE, hasRealReply, isOnShow, lastRealReply, requests, runAutoEscalation, takeDraft, useRequestsVersion, wasOnHold, withLocal } from "../lib/store";
import { prefersReducedMotion, useEntrance } from "../lib/motion";
import { useWork, type WorkPhase } from "../lib/work";
import { useToast } from "../components/Toasts";
import s from "./RequestDetail.module.css";

/**
 * A3 · Request detail (partner admin). Where the admin solves the request without leaving the page.
 * Top bar (title, status, owner, reply due, actions) · chat + reply box · right panel (next action, customer).
 * Every status change goes through lib/store, so the Inbox and the sidebar count show the same thing.
 *
 * A7b · Escalated request (Ecomdy, /admin/ecomdy/escalated/:id): the same page for a partner request escalated to
 * Ecomdy. Adds "Why it came up" + "What the partner tried", the FULL history (partner staff as "Hoa · Brightway Ads",
 * partner notes in their own colour), Reply & solve and Send back to partner.
 * Owner: every request has one from the start (auto-assign, lib/owners). Only the team leader sees Reassign.
 * Ecomdy's own internal notes never show on the partner side.
 *
 * A7e · Ecomdy appeal (/admin/ecomdy/appeals/:id): the A4 appeal page for a block Ecomdy placed, on its own customer
 * or a partner's. Same Unblock / Keep block. A partner customer's appeal shows the partner's name, and Ecomdy's
 * reply reaches the customer under the partner's brand (white label), never as Ecomdy.
 *
 * The chat card is a scrollable panel with a fixed height (useChatPanel); the composer (reply box) sits right under it,
 * in normal flow, and never covers a message. A new note or reply scrolls the chat, not the page, so the composer and
 * its Reply / Internal note tabs never move. Toasts float (top right) instead of pushing the page down.
 * Appeals: the decision bar (Ask for more info, Keep block, Unblock) sits right above the composer (not sticky); the
 * Appeal card with its proof stays above, fully visible. Ask for more info is not a decision:
 * it sets Waiting for customer and pauses the decide-by clock.
 * "Send reply" (stays open) and "Send & solve": no question first, a toast with Undo instead (lib/actions).
 * Right column: Properties on top (status, urgency, owner, reply due, Remind me while waiting).
 */

interface Loaded {
  /** As the api returned it; the page shows withLocal(c), so Undo shows at once. */
  c: Conversation;
  notes: InternalNote[];
  team: Agent[];
  /** Everyone, both sides: names partner staff on Ecomdy's screens, and tells whose notes are whose. */
  agents: Agent[];
  partners: Partner[];
  products: Product[];
  targets: ReplyTimeTarget[];
  /** Other requests from the same customer that this team can see. */
  past: Conversation[];
  saved: SavedReply[];
  appeal: Appeal | null;
  block: AccountBlock | null;
  /** Earlier appeals on the same block, newest first. */
  history: Appeal[];
  /** Appeals behind past requests (so their status pills are right). */
  pastAppeals: Map<ID, Appeal>;
}

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "notFound" }
  | { kind: "ready"; data: Loaded };

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/** "15 Dec, 3:54 PM": the admin clock (lib/time), same as the rest of the admin. */
const shortDate = (iso: string) => dueDateText(iso);

async function load(id: ID): Promise<State> {
  try {
    await runAutoEscalation(); // a request past Settings' late limit is already with Ecomdy
    // Everything in one round (each fake api call waits 0.4 s); appeals need one more round for their details.
    const [raw, allNotes, team, agents, partners, products, targets, all, saved] = await Promise.all([
      api.getConversationForAdmin(me, id),
      api.listInternalNotes(me, id),
      api.listTeam(me),
      api.listAgents(),
      api.listPartners(),
      api.listProducts(),
      api.listReplyTimeTargets(me),
      api.listConversations(me),
      api.listSavedReplies(me),
    ]);
    // Appeals of blocks Ecomdy placed go straight to Ecomdy: for this team they don't exist.
    // Ecomdy: a partner request only while it's escalated (privacy rule).
    if (!isShownTo(me, raw)) return { kind: "notFound" };
    const c = withLocal(raw);
    // Ecomdy's internal notes stay hidden from the partner. (The api returns every note.)
    const notes = me.side === "partner" ? allNotes.filter((n) => agents.find((a) => a.id === n.agentId)?.team !== "ecomdy") : allNotes;
    // Same customer, same place (a partner, or Ecomdy's own), and only what this side may see:
    // on an escalated request Ecomdy sees the customer's past ESCALATED requests, never their other partner requests.
    const past = all
      .filter((x) => x.id !== id && sameCustomer(x, c) && x.partnerId === c.partnerId && isShownTo(me, x))
      .map(withLocal);
    // Second round only when there are appeals: this one (+ its block) and the ones behind past requests.
    const pastAppealIds = past.flatMap((p) => (p.appealId ? [p.appealId] : []));
    const [appeal, block, ...pastList] = await Promise.all([
      c.appealId ? api.getAppeal(c.appealId) : null,
      c.appealId ? api.getBlockForAppeal(me, c.appealId) : null,
      ...pastAppealIds.map((aid) => api.getAppeal(aid)),
    ]);
    const pastAppeals = new Map(pastList.flatMap((a) => (a ? [[a.id, a] as const] : [])));
    const history = appeal
      ? [...pastAppeals.values()].filter((a) => a.blockId === appeal.blockId).sort((x, y) => y.sentAt.localeCompare(x.sentAt))
      : [];
    return { kind: "ready", data: { c: raw, notes, team, agents, partners, products, targets, past, saved, appeal, block, history, pastAppeals } };
  } catch (e) {
    if (e instanceof NotFoundError) return { kind: "notFound" };
    return { kind: "error", message: errorText(e) };
  }
}

/** Route wrapper: a new id starts a fresh page (no leftover state from the last request). */
export function RequestDetailRoute() {
  const { id = "" } = useParams();
  return <RequestDetail key={id} id={id} />;
}

function RequestDetail({ id }: { id: ID }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  useToast(notice, (n) => ({ kind: n.kind, content: n.text })); // components/Toasts: 4s, pause on hover, × to close
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [decision, setDecision] = useState<"unblock" | "keep" | null>(null);
  /** After Solve: the "Add this answer to the chatbot?" card (right column), then its dialog. */
  const [botOffer, setBotOffer] = useState(false);
  const [botOpen, setBotOpen] = useState(false);
  const [sendBackOpen, setSendBackOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  /** An undone reply's text, on its way back to the reply box. */
  const [draft, setDraft] = useState<{ text: string; n: number } | null>(null);
  const ra = useRequestActions(state.kind === "ready" ? state.data.team : [], { onSolved: () => setBotOffer(true) });
  // The chat scrolls inside its card; the composer sits right under it, in normal flow (see useChatPanel).
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  useChatPanel(chatScrollRef, composerRef, state.kind === "ready" ? state.data.c.id : null, state.kind === "ready" && Boolean(state.data.c.appealId));
  const version = useRequestsVersion();
  const location = useLocation();
  const navigate = useNavigate();

  // Chat motion: messages and notes already there on first load don't animate, and the chat opens at the newest.
  // One that arrives later (a reply or note just sent) fades in + 6px up, and the chat (not the page) scrolls to it.
  const seen = useRef<Set<ID> | null>(null);
  const shown = state.kind === "ready" ? withLocal(state.data.c) : null;
  const chatIds = state.kind === "ready" ? [...shown!.messages.map((m) => m.id), ...state.data.notes.map((n) => n.id)] : null;
  const chatKey = chatIds?.join(",");
  // A new urgency or reassign line: the chat scrolls to it too (not on first load, not on Undo).
  const urgencyAt = shown ? [urgencyOf(shown).change?.at ?? "", ownerOf(shown).reassign?.at ?? ""].sort()[1] : null;
  const lastUrgencyAt = useRef<string | null>(null);
  useEffect(() => {
    const before = lastUrgencyAt.current;
    lastUrgencyAt.current = urgencyAt;
    const panel = chatScrollRef.current;
    if (panel && before !== null && urgencyAt !== null && urgencyAt > before) panel.scrollTo({ top: panel.scrollHeight, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [urgencyAt]);
  useEffect(() => {
    if (!chatIds) return;
    const panel = chatScrollRef.current;
    if (!seen.current) { seen.current = new Set(chatIds); if (panel) panel.scrollTop = panel.scrollHeight; return; }
    // A held reply that has just gone out is the same message with its real id: nothing new to show.
    const fresh = chatIds.filter((x) => !seen.current!.has(x) && !wasOnHold(x));
    fresh.forEach((x) => seen.current!.add(x));
    if (fresh.length && panel) panel.scrollTo({ top: panel.scrollHeight, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatKey]);
  const isNew = (x: ID) => seen.current !== null && !seen.current.has(x) && !wasOnHold(x);
  // Ecomdy opens partner requests from Escalated (A7b) and appeals from Appeals (A7e); everything else belongs to the Inbox.
  const page = location.pathname.includes("/escalated/") ? "escalated" : location.pathname.includes("/appeals/") ? "appeals" : "inbox";
  const listPath = page === "inbox" ? inboxPath() : `${basePath()}/${page}`;
  const from = (location.state as { from?: string } | null)?.from ?? "";
  // A whole address: "All requests" (Ecomdy's Inbox + Escalated + Appeals in one list).
  const fromAll = from.startsWith("/");
  const listName = fromAll ? "All requests" : page === "escalated" ? "Escalated" : page === "appeals" ? "Appeals" : "Inbox";
  // Back to the list with the same tab and filters the admin came from.
  const backTo = fromAll ? from : `${listPath}${from}`;

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    load(id).then(setState);
  }, [id]);

  // Load, and re-read quietly whenever any request changes (e.g. after Send or Solve).
  useEffect(() => {
    let live = true;
    load(id).then((next) => {
      if (!live) return;
      // A failed quiet refresh keeps what's on screen.
      setState((prev) => (next.kind === "error" && prev.kind === "ready" ? prev : next));
    });
    // Undone (or not sent): the text goes back to the reply box.
    const text = takeDraft(id);
    if (text) setDraft((d) => ({ text, n: (d?.n ?? 0) + 1 }));
    return () => { live = false; };
  }, [id, version]);

  /** Show the result of an action straight away (the quiet refresh follows). */
  function show(c: Conversation, appealPatch?: Partial<Appeal>) {
    setState((prev) => {
      if (prev.kind !== "ready") return prev;
      const appeal = prev.data.appeal && appealPatch ? { ...prev.data.appeal, ...appealPatch } : prev.data.appeal;
      return { ...prev, data: { ...prev.data, c, appeal } };
    });
  }

  // "Recent" in the Ctrl+K search (it leaves out ids this person can't see).
  useEffect(() => { addRecent(me.agentId, id); }, [id]);

  // Ctrl+K and single keys: the same actions as the buttons (lib/keys). Esc goes back, unless a reply is half written.
  const rights = shown ? can(shown) : null;
  const pickAt = (pick: string) => under(document.querySelector(`[data-properties] [data-pick="${pick}"]`) ?? document.body);
  const commands: Command[] = [];
  if (shown && rights?.urgency) commands.push({ id: "urgency", label: "Change urgency", key: KEYS.urgency, icon: icons.urgency, run: () => ra.pickUrgency([shown], pickAt("urgency")) });
  if (shown && rights?.reassign) commands.push({ id: "reassign", label: "Reassign", key: KEYS.reassign, icon: icons.reassign, run: () => ra.pickOwner([shown], pickAt("owner")) });
  if (shown && rights?.solve) commands.push({ id: "solve", label: "Solve", key: KEYS.solve, icon: icons.solve, off: rights.solveOff, run: () => ra.solve([shown]) });
  usePageCommands(commands);
  useShortcuts((e) => {
    if (e.key !== "Escape") return;
    if ([...document.querySelectorAll<HTMLTextAreaElement>("main textarea")].some((x) => !x.closest("dialog") && x.value.trim())) return;
    e.preventDefault();
    navigate(backTo);
  });

  // Entrance when the request first shows (lib/motion): title, actions, then each column's blocks one by one.
  const entrance = useEntrance(state.kind !== "loading");

  if (state.kind === "loading") return <Loading backTo={backTo} listName={listName} />;
  if (state.kind === "notFound") {
    return (
      <main className={s.state}>
        <BackLink to={backTo} label={listName} />
        <h1>Request not found</h1>
        <p>We couldn't find request #{id}. It may have been removed, or it belongs to another team.</p>
        <Button variant="secondary" href={backTo}>Back to {listName}</Button>
      </main>
    );
  }
  if (state.kind === "error") {
    return (
      <main className={s.state} role="alert">
        <BackLink to={backTo} label={listName} />
        <h1>Couldn't load this request</h1>
        <p>⚠ {state.message}</p>
        <Button variant="secondary" onClick={reload}>Retry</Button>
      </main>
    );
  }

  const c = shown!;
  const { notes, team, agents, partners, products, targets, past, saved, appeal, block, history, pastAppeals } = state.data;
  // Ecomdy keeps each request on its own list's address: Inbox, Escalated (A7b) or Appeals (A7e).
  if (me.side === "ecomdy" && ecomdySection(c) !== page) return <Navigate to={requestPath(me, c)} replace state={location.state} />;
  // A partner's customer on Ecomdy's screen: an escalated request (A7b) or an appeal of Ecomdy's block (A7e).
  const partnerCustomer = me.side === "ecomdy" && c.partnerId !== null;
  // A7b only: escalation actions, partner staff and partner notes in the history.
  const escalatedView = partnerCustomer && !c.appealId;
  // Email is optional: replies go to the customer's chat, + email only when they gave one.
  const email = emailState(c);
  const to = sendsTo(c);
  // A7e: an appeal of Ecomdy's block, on Ecomdy's screen. Decide by sits in the Appeal card.
  const ecomdyAppeal = me.side === "ecomdy" && Boolean(c.appealId);
  const partnerName = partners.find((p) => p.id === c.partnerId)?.name ?? "Partner";
  const row = toRow(me, c, { team, products, targets, appeals: appeal ? new Map([[appeal.id, appeal]]) : undefined });
  const status = requestStatus(c);
  const mine = canAct(me, c); // this team is handling it
  const isEscalated = c.escalation?.state === "escalated" && c.handledBy !== me.side;
  const solved = status === "solved";
  const decided = isDecided(appeal);
  // White-label hint (partner customers: on the partner's own screens, and on Ecomdy's when it handles one):
  // above Unblock / Keep block and above the reply box.
  const customerSeesHint = (me.side === "partner" || partnerCustomer) && mine && !solved && !decided;
  // A4: only the team that placed the block decides, and only once.
  const canDecide = mine && Boolean(appeal) && !decided && block?.blockedBy === me.side;
  const blockedByName = !block ? "—" : block.blockedBy !== me.side ? "Ecomdy" : team.find((a) => a.id === block.blockedByAgentId)?.firstName ?? (me.side === "ecomdy" ? "Ecomdy team" : "Your team"); // matches the Appeals list
  const nameOf = (agentId: ID | null) => (agentId ? staffName(me, agentId, team) : "—");
  // While Send & solve still plays, the new reply doesn't unlock Solve in the top bar yet.
  const staffReplied = hasRealReply(isOnShow(id) && !ra.busy.has(id) ? state.data.c : c); // a question from "Ask for more info" doesn't count
  const dueText = replyDueText(row);
  // Urgency: from the rule the chatbot matched, or changed by hand. A partner's rule text stays on the partner's
  // side: Ecomdy sees the urgency on a partner request, not the partner's internal rule.
  const urg = urgencyOf(c);
  const ruleText = partnerCustomer ? "Set by the partner's urgency rules" : urg.rule.text;
  const changedBy = (agentId: ID) => {
    const a = agents.find((x) => x.id === agentId);
    if (!a) return ESCALATION_OWNER;
    if (a.team !== me.side) return me.side === "partner" ? ESCALATION_OWNER : `${a.firstName} · ${partnerName}`;
    return a.id === me.agentId ? `${a.firstName} (you)` : a.firstName;
  };
  /** History line: "Linh", "Hoa · Brightway Ads" (on Ecomdy's side), or "Ecomdy team" (partners never see Ecomdy names). */
  const actorName = (agentId?: ID) => (agentId ? changedBy(agentId).replace(" (you)", "") : ESCALATION_OWNER);
  // Every request has an owner from the start (auto-assign). Only the team leader can Reassign, with a reason.
  const ownerInfo = mine ? ownerOf(c) : null;
  const allowed = can(c);
  // Settings → Escalation rules: "Admins only" hides Escalate from Agents.
  // Only partner teams escalate (Ecomdy staff ARE Ecomdy). Settings → "Admins only" hides it from Agents.
  const canEscalate = me.side === "partner" && mine && !solved && !c.appealId && mayEscalate(team.find((a) => a.id === me.agentId)?.role);
  // Appeals end with Unblock / Keep block, never Solve. Ecomdy's escalated requests also have "Send & solve" in the composer;
  // Solve here closes one after a "Send reply".
  const canSolve = mine && !solved && !c.appealId;
  // Hide "Sent back to your team" once the owner has replied (or solved it): it's been dealt with.
  const sentBackOpen = c.escalation?.state === "sent_back" && mine && !solved
    && !c.messages.some((m) => m.from === "team" && m.sentAt > c.escalation!.at);
  // No admin Reopen: the customer reopens from the chat if it isn't solved.

  const noReplyReason = isEscalated
    ? "Ecomdy is handling this request, so you can't reply. You can add internal notes."
    : decided
      ? "This appeal is decided, and the customer has the answer. You can add internal notes."
      : solved
        ? "This request is solved. If the customer says it isn't, it comes back here."
        : undefined;

  // Suggested chatbot answer after Solve: the customer's question + the latest real reply (never a question).
  const lastStaffReply = lastRealReply(c);

  return (
    <main className={s.page} {...entrance.attrs}>
      {/* ---------- 1. Top bar ---------- */}
      <header className={s.topbar}>
        <div className={`${s.heading} enter-title`}>
          <BackLink to={backTo} label={listName} />
          <h1 className={s.title}>{row.title}</h1>
          {/*
            One row: status pill · urgency (dot + word, like the tables; its reason on hover; a pencil to change it) ·
            then grey details: #id · Owner: name · reply status. Each item stays whole: a narrow screen wraps between items.
          */}
          <dl className={s.meta}>
            <div className={s.metaItem}>
              <dt className="sr-only">Status</dt>
              <dd><StatusPill status={status} note={accountNote(appeal)} full /></dd>
              {row.ownerLabel === ESCALATION_OWNER && (
                <dd className={s.handledBy}><span aria-hidden="true">🔒 </span>Handled by Ecomdy · view only</dd>
              )}
            </div>
            <div className={s.metaItem}>
              <dt className="sr-only">Urgency</dt>
              <dd className={s.urgency}>
                <span className={s.urgencyWord} data-urgency title={`Reason: ${ruleText}`}>
                  <UrgencyPill urgency={urg.urgency} dot body />
                  <span className="sr-only"> (reason: {ruleText})</span>
                </span>
                {allowed.urgency && (
                  <button type="button" className={s.pencil} aria-label="Change urgency" aria-haspopup="menu" data-hint="Change urgency" data-hint-key={KEYS.urgency} onClick={(e) => ra.pickUrgency([c], under(e.currentTarget))}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                    </svg>
                  </button>
                )}
              </dd>
            </div>
            <div className={`${s.metaItem} ${s.detail}`}><dt className="sr-only">Request</dt><dd className={s.id}>#{c.id}</dd></div>
            <div className={`${s.metaItem} ${s.detail}`}><dt>Owner:</dt><dd><OwnerName row={row} /></dd></div>
            {!solved && !decided && !ecomdyAppeal && (
              <div className={`${s.metaItem} ${s.detail}`}>
                {/* Appeals keep their "Decide by" label (a bare date would mean nothing). Requests show only the status. */}
                {c.appealId ? <dt>Decide by</dt> : <dt className="sr-only">Reply</dt>}
                {/* Same as the lists: bold red "Late by …" when late, else the value colour; the full date on hover. */}
                <dd className={(c.appealId ? row.overdue : redLate(row)) ? s.late : undefined} title={row.dueAt ? `${c.appealId ? "Decide by" : "Due"} ${fullDateText(row.dueAt)}` : undefined}>
                  {c.appealId && row.dueAt ? (
                    row.overdue ? <>{lateByText(row.dueAt)}<span className="sr-only"> (decide by {dueDateText(row.dueAt)})</span></> : dueDateText(row.dueAt)
                  ) : dueText}
                </dd>
              </div>
            )}
          </dl>
          {urg.change && (
            <p className={s.urgencyChange}>
              Changed by {changedBy(urg.change.byAgentId)} from {urgencyLabel[urg.change.from]}
            </p>
          )}
          {ownerInfo?.reassign && (
            <p className={s.urgencyChange}>
              Reassigned by {changedBy(ownerInfo.reassign.byAgentId)}: {ownerInfo.reassign.reason}
            </p>
          )}
        </div>

        {mine && (
          <div className={`${s.actionsWrap} enter-filters`}>
          <div className={s.actions}>
            {allowed.reassign && <Button variant="secondary" aria-haspopup="menu" data-hint="Reassign" data-hint-key={KEYS.reassign} onClick={(e) => ra.pickOwner([c], under(e.currentTarget))}>Reassign</Button>}
            {canEscalate && <Button variant="secondary" onClick={() => setEscalateOpen(true)}>Escalate to Ecomdy</Button>}
            {escalatedView && !solved && (
              <div className={s.escalatedActions}>
                <Button variant="secondary" onClick={() => setSendBackOpen(true)}>Send back to partner</Button>
              </div>
            )}
            {canSolve && (
              <SolveButton
                id={c.id}
                disabled={!staffReplied}
                phase={ra.busy.has(c.id) ? (ra.busy.get(c.id) === "saving" ? "busy" : "done") : null}
                onSolve={() => ra.solve([c])}
              />
            )}
          </div>
          </div>
        )}
      </header>

      {/* Special cases */}
      {isEscalated && solved && (
        <Banner title="Escalated to Ecomdy">Ecomdy replied in the customer's chat and solved it.</Banner>
      )}
      {isEscalated && !solved && c.escalation!.note === AUTO_LATE_NOTE && (
        <Banner title="Escalated to Ecomdy">
          Escalated automatically: nobody on your team replied within {lateLimitText(getRules().autoEscalateHours)}. Ecomdy now replies in the customer's chat.
        </Banner>
      )}
      {isEscalated && !solved && c.escalation!.note !== AUTO_LATE_NOTE && (
        <Banner title="Escalated to Ecomdy">
          Ecomdy now replies in the customer's chat. Your note: “{c.escalation!.note}”
        </Banner>
      )}
      {escalatedView && c.escalation && (
        <section className={s.whyCard} aria-labelledby="why-title">
          <h2 id="why-title" className="admin-label">Why it came up</h2>
          <p className={s.whyMeta}>
            <WhyPill c={c} />
            <span>
              {partnerName} · {whyEscalated(c) === "auto"
                ? "Escalated automatically"
                : `Escalated by ${agents.find((a) => a.id === c.escalation!.agentId)?.firstName ?? "the partner team"}`}
              {" · "}<time dateTime={c.escalation.at}>{shortDate(c.escalation.at)}</time>
            </span>
          </p>
          {whyEscalated(c) === "partner" && <p className={s.whyNote}>“{c.escalation.note}”</p>}
          <p className={s.whyTried}><strong>What the partner tried:</strong> {partnerTried(c, notes, agents)}</p>
        </section>
      )}
      {sentBackOpen && <SentBackBanner note={c.escalation!.note} />}

      <div className={s.columns}>
        {/* ---------- 2. Middle ---------- */}
        <div className={`${s.main} enter-rows`}>
          {appeal && (
            <AppealCard appeal={appeal} block={block} blockedByName={blockedByName} history={history} nameOf={nameOf}
              decide={canDecide ? (
              <section className={`${s.decisionBar} ${s.decisionInCard}`} aria-labelledby="decide-title">
                <div className={s.decisionText}>
                  <h2 id="decide-title" className={s.decisionTitle}>Decide this appeal</h2>
                  {customerSeesHint && <p className={s.customerSeesTop}>{customerSees()}</p>}
                </div>
                <div className={s.actions}>
                  {/* Not a decision: asks the customer, sets Waiting for customer and pauses the decide-by clock. */}
                  <Button variant="secondary" onClick={() => setAskOpen(true)}>Ask for more info</Button>
                  <Button variant="secondary" className="admin-danger" onClick={() => setDecision("keep")}>Keep block</Button>
                  <WorkButton onClick={() => setDecision("unblock")}>Unblock</WorkButton>
                </div>
              </section>
              ) : undefined}
              decideBy={!ecomdyAppeal ? null
                : row.dueAt ? { text: row.overdue ? lateByText(row.dueAt) : dueDateText(row.dueAt), late: row.overdue, full: fullDateText(row.dueAt) }
                : status === "waiting" ? { text: "Paused", late: false, full: "Paused while waiting for the customer's answer" }
                : null} />
          )}

          <section className={s.summary} aria-labelledby="summary-title">
            <h2 id="summary-title" className="admin-label">Chatbot summary</h2>
            {c.summary ? (
              <p>{c.summary}</p>
            ) : (
              <p><strong>{requestTitle(c)}</strong>{firstCustomerMessage(c) && <> · “{firstCustomerMessage(c)}”</>}</p>
            )}
          </section>

          <section className={s.chat} aria-labelledby="chat-title">
            <h2 id="chat-title" className={s.sectionTitle}>Chat</h2>
            {/* Messages scroll inside the card (height: useChatPanel), so the composer below never covers one. */}
            <div ref={chatScrollRef} className={s.chatScroll} tabIndex={0} aria-label="Chat messages, scrollable">
            <ChatLog label="Chat with the customer">
              {timeline(c.messages, notes, chatEvents(c, notes, appeal, solved).filter((e) => e.kind !== "solved" || !ra.busy.has(c.id))).map((item, i, all) => {
                const when = chatTime(item.at, all[i - 1]?.at);
                if (item.kind === "event") {
                  const text = eventText(item.event, (id) =>
                    escalatedView ? staffLabelForEcomdy(me, id, agents, partners) : team.some((a) => a.id === id) ? staffName(me, id, team) : null);
                  if (item.event.kind === "urgency") {
                    return (
                      <p key={`e-${i}`} className={s.event} data-event="urgency">
                        <span><span className="sr-only">Update: </span>{actorName(item.event.agentId)} changed urgency from {urgencyLabel[item.event.from!]} to {urgencyLabel[item.event.to!]}, <time dateTime={item.at}>{dueDateText(item.at)}</time></span>
                      </p>
                    );
                  }
                  const re = item.event.reassign;
                  // Who, from whom, to whom, why and when. The reason is the leader's own team's business: never shown to the other side.
                  if (re && text) {
                    return (
                      <p key={`e-${i}`} className={s.event} data-event="reassign">
                        <span><span className="sr-only">Update: </span>{actorName(re.byAgentId)} reassigned this{re.fromAgentId && ` from ${actorName(re.fromAgentId)}`} to {actorName(item.event.agentId)}{agents.find((a) => a.id === re.byAgentId)?.team === me.side && `: “${re.reason}”`}, <time dateTime={item.at}>{dueDateText(item.at)}</time></span>
                      </p>
                    );
                  }
                  if (!text) return null; // e.g. an Ecomdy teammate on the partner side: never named there
                  return (
                    <p key={`e-${i}`} className={s.event}>
                      <span><span className="sr-only">Update: </span>{text} · <time dateTime={item.at}>{when}</time></span>
                    </p>
                  );
                }
                if (item.kind === "message") {
                  const sender = escalatedView && item.message.from === "team"
                    ? staffLabelForEcomdy(me, item.message.agentId, agents, partners)
                    : senderName(item.message, team);
                  return <Bubble key={item.message.id} message={item.message} sender={sender} when={when} isNew={isNew(item.message.id)} />;
                }
                const author = agents.find((a) => a.id === item.note.agentId);
                const partnerNote = escalatedView && author?.team === "partner";
                const label: ReactNode = !escalatedView
                  ? "Internal note · only staff see this"
                  : partnerNote
                    ? <><span aria-hidden="true">🔒 </span>Partner note · {partnerName}</>
                    : "Ecomdy note · the partner doesn't see this";
                return (
                  <article key={item.note.id} id={`chat-item-${item.note.id}`}
                    className={`${partnerNote ? s.partnerNote : s.note}${isNew(item.note.id) ? " motion-new" : ""}`}>
                    <p className={s.noteLabel}>{label}</p>
                    <p className={s.noteText}>{item.note.text}</p>
                    <p className={s.noteMeta}>
                      {escalatedView ? staffLabelForEcomdy(me, item.note.agentId, agents, partners) : staffName(me, item.note.agentId, team)}
                      {" · "}<time dateTime={item.note.createdAt}>{shortDate(item.note.createdAt)}</time>
                    </p>
                  </article>
                );
              })}
            </ChatLog>
            </div>
          </section>

          {/* Right under the chat card, in normal flow (not sticky). An appeal's decide row is in the Appeal card, under the proof. */}
          <div ref={composerRef} className={s.composer}>
            <ReplyBox
              canReply={mine && !solved && !decided}
              sendVariant={canDecide ? "secondary" : "primary"}
              noReplyReason={noReplyReason}
              savedReplies={saved}
              showAsk={!c.appealId}
              footerNote={customerSeesHint && !canDecide ? customerSees() : undefined}
              sendLabel="Send reply"
              replyHint={`Sends to ${to}${canSolve ? ". Send reply keeps the request open." : ""}`}
              draft={draft}
              onReply={(text, saved) => sendReply(c, text, false, to, saved)}
              onReplyAndSolve={canSolve ? async (text, saved) => { await sendReply(c, text, true, to, saved); setBotOffer(true); } : undefined}
              onAskForInfo={async (text) => { show(await requests.askForMoreInfo(c, text)); setNotice({ kind: "ok", text: `Question sent to ${to}. Status: Waiting for customer.` }); }}
              onNote={async (text) => { await requests.addNote(c.id, text, c); setNotice({ kind: "ok", text: "Internal note added." }); }}
            />
          </div>
        </div>

        {/* ---------- 3. Right panel ---------- */}
        <aside className={`${s.side} enter-rows`}>
          <Properties c={c} row={row} ra={ra} mine={mine}
            due={solved || decided ? { text: decided ? "Decided" : "Solved" }
              : !c.appealId || (row.overdue && row.dueAt) ? { row }
              : row.dueAt ? { text: dueDateText(row.dueAt), full: `Decide by ${fullDateText(row.dueAt)}` }
              : { text: status === "waiting" ? "Paused" : "—", full: status === "waiting" ? "Paused while waiting for the customer's answer" : undefined }} />

          {/* After Solve. A card, not a dialog that opens by itself, so the toast's Undo stays in reach.
              Not when Ecomdy solves a partner's request (that's the partner's chatbot). */}
          {botOffer && solved && !escalatedView && !c.appealId && (
            <section className={`${s.botOffer} motion-new`} aria-labelledby="bot-offer-title">
              <h2 id="bot-offer-title" className={s.cardTitle}>Add this answer to the chatbot?</h2>
              <p>Next time a customer asks this, the chatbot can answer it straight away.</p>
              <div className={s.actions}>
                <WorkButton onClick={() => setBotOpen(true)}>Add to chatbot answers</WorkButton>
                <Button variant="secondary" onClick={() => setBotOffer(false)}>Not now</Button>
              </div>
            </section>
          )}

          <section className={s.nextAction} aria-labelledby="next-title">
            <h2 id="next-title" className="admin-label">Next action</h2>
            <p>{nextAction(me, c, team, appeal)}</p>
          </section>

          <section className="admin-card" aria-labelledby="customer-title">
            <div className={s.card}>
              <h2 id="customer-title" className={s.cardTitle}>Customer</h2>
              <dl className={s.facts}>
                <div>
                  <dt>Email</dt>
                  <dd>
                    {/* Email is optional: "No email" when the customer gave none (replies then go to the chat only). */}
                    {email !== "none" && <span className={s.email}>{c.customer.email}</span>}
                    <span className={email === "verified" ? s.tagVerified : email === "none" ? s.tagNone : s.tagMissing}>
                      {email === "verified" ? "Email ✓ verified" : email === "none" ? "No email" : <><span aria-hidden="true">⚠ </span>not found</>}
                    </span>
                  </dd>
                </div>
                {partnerCustomer && <div><dt>Partner</dt><dd>{partnerName}</dd></div>}
                <div><dt>Product</dt><dd>{row.productName}</dd></div>
                <div><dt>Account ID</dt><dd>{c.customer.accountId ?? "—"}</dd></div>
              </dl>

              <h3 className={s.factLabel}>Past requests</h3>
              {past.length === 0 ? (
                <p className={s.muted}>{escalatedView ? "No other escalated requests from this customer." : "No other requests from this customer."}</p>
              ) : (
                <ul className={s.past}>
                  {past.map((p) => (
                    <li key={p.id}>
                      <Link to={requestPath(me, p)} state={location.state} className={s.pastLink}>
                        <span className={s.pastTitle}>{requestTitle(p)}</span>
                        <span className={s.pastMeta}>#{p.id} <StatusPill status={requestStatus(p)} note={accountNote(p.appealId ? pastAppeals.get(p.appealId) : undefined)} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

        </aside>
      </div>

      <EscalateModal
        open={escalateOpen}
        onClose={() => setEscalateOpen(false)}
        onEscalate={async (note) => {
          show(await requests.escalate(c.id, note));
          setEscalateOpen(false);
          setNotice({ kind: "ok", text: "Escalated. Ecomdy will reply in the customer's chat." });
        }}
      />

      {ra.ui}
      <SendBackModal
        open={sendBackOpen}
        partnerName={partnerName}
        onClose={() => setSendBackOpen(false)}
        onSendBack={async (reason) => {
          await requests.sendBack(c, reason);
          setSendBackOpen(false);
          // Ecomdy can't see it any more (privacy rule), so back to the list with the result.
          navigate(`${basePath()}/escalated`, { replace: true, state: { notice: `Request #${c.id} sent back to ${partnerName}. Their team sees your reason.` } });
        }}
      />

      <UnblockModal
        to={to}
        open={decision === "unblock"}
        onClose={() => setDecision(null)}
        onUnblock={async (note) => {
          show(await requests.unblock(c, note), { status: "unblocked", decidedBy: me.agentId, decidedAt: new Date().toISOString() });
          setDecision(null);
          setNotice({ kind: "ok", text: `Account unblocked and request solved. The message went to ${to}.` });
          // No "Add to chatbot answers": an appeal is about one person's account, not a reusable answer (Bel).
        }}
      />

      <KeepBlockModal
        to={to}
        open={decision === "keep"}
        onClose={() => setDecision(null)}
        onKeep={async (reason) => {
          show(await requests.keepBlock(c, reason), { status: "kept_blocked", decisionReason: reason, decidedBy: me.agentId, decidedAt: new Date().toISOString() });
          setDecision(null);
          setNotice({ kind: "ok", text: `Block kept and request solved. Your reason went to ${to}.` });
          // No "Add to chatbot answers" here either (see Unblock).
        }}
      />

      <AskInfoModal
        to={to}
        open={askOpen}
        onClose={() => setAskOpen(false)}
        onAsk={async (question) => {
          show(await requests.askForMoreInfo(c, question));
          setAskOpen(false);
          setNotice({ kind: "ok", text: `Question sent to ${to}. Status: Waiting for customer. The decide-by clock is paused.` });
        }}
      />

      <BotAnswerModal
        open={botOpen}
        question={firstCustomerMessage(c) || requestTitle(c)}
        answer={lastStaffReply}
        onClose={() => setBotOpen(false)}
        onAdd={async ({ question, answer }, saved) => {
          // Shows in Chatbot knowledge (type: Chatbot answers) as "From request #c-…".
          await library.createAnswer(me, { question, alsoMatches: [], answer, issueType: c.issueType, productId: c.productId, fromConversationId: c.id });
          await saved();
          addActivity(activityFrom(me, "added_to_chatbot", c));
          setBotOpen(false);
          setBotOffer(false);
          setNotice({ kind: "ok", text: "Added to chatbot answers. Find it in Chatbot knowledge." });
        }}
      />
    </main>
  );
}

// ---------- Pieces ----------

/**
 * White label: a partner's customer never sees Ecomdy's name or the staff member's.
 * Partner screens never name Ecomdy, so there it only says the name stays hidden.
 */
const customerSees = () =>
  me.side === "partner"
    ? "Customer sees: Support team (your name stays hidden)"
    : "Customer sees: Support team (your name and Ecomdy stay hidden)";

/** "Decide by" for appeals: a real date, e.g. "Wed 9 Dec, 17:00". */

/**
 * Unblock, with an optional note for the customer (sent with "Your account is unblocked." to the customer's chat,
 * + email when they gave one). `to`: lib/requests sendsTo.
 */
function UnblockModal({ to, open, onClose, onUnblock }: { to: string; open: boolean; onClose: () => void; onUnblock: (note: string) => Promise<void> }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  async function go() {
    setBusy(true);
    setError(null);
    try { await onUnblock(note.trim()); setNote(""); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <Modal
      open={open}
      title="Unblock this account?"
      onClose={() => { setError(null); onClose(); }}
      actions={
        <>
          <Button variant="secondary" onClick={() => { setError(null); onClose(); }}>Cancel</Button>
          <WorkButton loading={busy} loadingLabel="Unblocking…" onClick={go}>Unblock</WorkButton>
        </>
      }
    >
      <p>The customer can use their account again. This goes to {to}:</p>
      <p className={s.quote}>
        “Your account is unblocked.”
        {note.trim() && <><br /><br />{note.trim()}</>}
      </p>
      <label htmlFor={id} className="admin-label">Note for the customer (optional)</label>
      <textarea
        id={id}
        className={s.modalText}
        rows={3}
        value={note}
        onChange={(e) => { setNote(e.target.value); setError(null); }}
        placeholder="e.g. Thanks for the statement. Please keep your card details up to date."
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className={s.modalHint}>If you write one, it's sent after “Your account is unblocked.”</p>
      {error && <p className={s.modalError} role="alert">⚠ {error}</p>}
    </Modal>
  );
}

function KeepBlockModal({ to, open, onClose, onKeep }: { to: string; open: boolean; onClose: () => void; onKeep: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  async function go() {
    if (!reason.trim()) { setError("Add the reason the block stays, so the customer knows why."); return; }
    setBusy(true);
    setError(null);
    try { await onKeep(reason.trim()); setReason(""); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <Modal
      open={open}
      title="Keep the block?"
      onClose={() => { setError(null); onClose(); }}
      actions={
        <>
          <Button variant="secondary" onClick={() => { setError(null); onClose(); }}>Cancel</Button>
          <WorkButton variant="secondary" main className="admin-danger" loading={busy} loadingLabel="Sending…" onClick={go}>Keep block</WorkButton>
        </>
      }
    >
      <p>The account stays blocked. Your reason is sent to {to}.</p>
      <label htmlFor={id} className="admin-label">Reason (required)</label>
      <textarea
        id={id}
        className={s.modalText}
        rows={4}
        value={reason}
        onChange={(e) => { setReason(e.target.value); setError(null); }}
        placeholder="e.g. The statement doesn't show the card owner's name."
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        aria-invalid={error ? true : undefined}
      />
      <p id={`${id}-hint`} className={s.modalHint}>The customer will see this reason</p>
      {error && <p id={`${id}-error`} className={s.modalError} role="alert">⚠ {error}</p>}
    </Modal>
  );
}

/**
 * Appeals: "Ask for more info". A message is required; it goes to the customer's chat (+ email), the status becomes
 * Waiting for customer and the decide-by clock pauses. Not a decision: Unblock and Keep block stay available.
 */
function AskInfoModal({ to, open, onClose, onAsk }: { to: string; open: boolean; onClose: () => void; onAsk: (question: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  async function go() {
    if (!text.trim()) { setError("Write what you need from the customer."); return; }
    setBusy(true);
    setError(null);
    try { await onAsk(text.trim()); setText(""); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return (
    <Modal
      open={open}
      title="Ask the customer for more info"
      onClose={() => { setError(null); onClose(); }}
      actions={
        <>
          <Button variant="secondary" onClick={() => { setError(null); onClose(); }}>Cancel</Button>
          <WorkButton loading={busy} loadingLabel="Sending…" onClick={go}>Send question</WorkButton>
        </>
      }
    >
      <p>This isn't a decision. The question goes to {to}, the status becomes Waiting for customer, and the decide-by clock pauses until they answer.</p>
      <label htmlFor={id} className="admin-label">Message (required)</label>
      <textarea
        id={id}
        className={s.modalText}
        rows={4}
        value={text}
        onChange={(e) => { setText(e.target.value); setError(null); }}
        placeholder="e.g. Please send a bank statement that shows the card owner's name."
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        aria-invalid={error ? true : undefined}
      />
      <p id={`${id}-hint`} className={s.modalHint}>The customer will see this message</p>
      {error && <p id={`${id}-error`} className={s.modalError} role="alert">⚠ {error}</p>}
    </Modal>
  );
}

/**
 * The chat card is a scrollable panel. Its message area gets a fixed height so that, with the page at the top, the
 * composer under it ends 32px above the bottom of the screen. Never under MIN_CHAT_PX (about 4–5 messages): a
 * readable chat matters more than fitting on one screen, so the page then scrolls a little. On an appeal (tall
 * Appeal card above) the chat card + composer then fill the screen once scrolled down to them.
 * The height doesn't depend on the messages, so adding a note, sending a reply or switching Reply / Internal note
 * never moves the composer. If something above goes away (e.g. the "Sent back" banner after a reply), the panel
 * grows by the same amount, so the composer still stays where it was. Re-measured on every render and on resize.
 */
const MIN_CHAT_PX = 300;
function useChatPanel(scrollRef: React.RefObject<HTMLDivElement | null>, composerRef: React.RefObject<HTMLDivElement | null>, requestId: string | null, fillScreen: boolean) {
  // Where the composer's bottom goes (page coordinates), fixed on the first measure of each request and on resize.
  const target = useRef<{ id: string | null; bottom: number } | null>(null);
  useLayoutEffect(() => {
    const fit = (reset: boolean) => {
      const panel = scrollRef.current;
      const composer = composerRef.current;
      if (!panel || !composer) return;
      // Page coordinates from the offsetTop chain, not getBoundingClientRect: the page entrance moves things with transforms.
      const top = (el: HTMLElement) => { let y = 0; for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) y += e.offsetTop; return y; };
      // Everything from the bottom of the message area to the bottom of the composer (card padding, gap, composer).
      const below = top(composer) + composer.offsetHeight - (top(panel) + panel.offsetHeight);
      const pageBottomPad = 32; // the page's own bottom padding (var(--space-8))
      if (reset || !target.current || target.current.id !== requestId) {
        const onScreen = window.innerHeight - pageBottomPad; // composer ends just above the bottom of the screen
        const atMin = top(panel) + MIN_CHAT_PX + below; // the chat at its minimum: the page scrolls a little
        let bottom = Math.max(onScreen, atMin);
        if (atMin > onScreen && fillScreen) {
          // An appeal (tall Appeal card above): the page scrolls anyway, so the chat card + composer fill the screen
          // under the 64px header once scrolled down to them.
          const card = panel.closest("section") as HTMLElement | null;
          if (card) bottom = Math.max(atMin, top(card) - 64 - 16 + window.innerHeight - pageBottomPad);
        }
        target.current = { id: requestId, bottom };
      }
      // Fixed while the request is open: if something above goes away (the "Sent back" banner after a reply),
      // the chat grows by that much, so the composer and its tabs don't move.
      const height = Math.max(MIN_CHAT_PX, target.current.bottom - below - top(panel));
      if (panel.style.height !== `${height}px`) panel.style.height = `${height}px`;
    };
    fit(false);
    const onResize = () => fit(true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });
}

function BackLink({ to, label = "Inbox" }: { to: string; label?: string }) {
  return <Link to={to} className={s.back}>← {label}</Link>;
}

/** "Sent back to your team": one line, the reason cut with "…" and a "Show more" link (only when it's cut). */
function SentBackBanner({ note }: { note: string }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const textRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const measure = () => { const el = textRef.current; if (el && !open) setCut(el.scrollWidth > el.clientWidth + 1); };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [note, open]);
  return (
    <section className={`${s.banner} ${s.bannerLine}`} role="note">
      <strong>Sent back to your team:</strong>
      <span ref={textRef} className={open ? s.bannerFull : s.bannerCut}>“{note}”</span>
      {(cut || open) && (
        <button type="button" className={s.bannerMore} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </section>
  );
}

function Banner({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={s.banner} role="note">
      <strong>{title}</strong>
      <span>{children}</span>
    </section>
  );
}

/** Solve is off until someone has replied to the customer; the hint says why. */
function SolveButton({ id, disabled, phase, onSolve }: { id: ID; disabled: boolean; phase: WorkPhase | null; onSolve: () => void }) {
  const hintId = useId();
  return (
    <span className={s.solve}>
      <WorkButton variant="secondary" disabled={disabled} phase={phase} loadingLabel="Solving…" doneLabel="Solved" data-solve-button={id} onClick={onSolve} data-hint={disabled ? undefined : "Solve"} data-hint-key={KEYS.solve}
        aria-describedby={disabled ? hintId : undefined}>
        Solve
      </WorkButton>
      {disabled && <span id={hintId} className={s.solveHint}>Reply to the customer first</span>}
    </span>
  );
}

type TimelineItem =
  | { kind: "message"; at: string; message: Message }
  | { kind: "note"; at: string; note: InternalNote }
  | { kind: "event"; at: string; event: ChatEvent };

/** At the same minute: "Assigned" comes before the reply it led to, every other event after the message it follows. */
const order = (item: TimelineItem) => (item.kind === "event" && item.event.kind === "assigned" ? 0 : item.kind === "event" ? 2 : 1);

/** Chat messages, internal notes and events, in time order. */
function timeline(messages: Message[], notes: InternalNote[], events: ChatEvent[]): TimelineItem[] {
  return [
    ...messages.map((m): TimelineItem => ({ kind: "message", at: m.sentAt, message: m })),
    ...notes.map((n): TimelineItem => ({ kind: "note", at: n.createdAt, note: n })),
    ...events.map((e): TimelineItem => ({ kind: "event", at: e.at, event: e })),
  ].sort((a, b) => a.at.localeCompare(b.at) || order(a) - order(b));
}

/** "2:15 PM"; with the day ("6 Dec, 2:15 PM") on the first item and whenever the day changes. Admin clock (UTC+7, lib/time). */
function chatTime(iso: string, previous?: string): string {
  if (previous && sameDay(previous, iso)) return clockText(iso);
  return dueDateText(iso);
}

/** Divider text. null = don't show it (the viewer may not see who it is). */
function eventText(e: ChatEvent, nameOf: (agentId: ID) => string | null): string | null {
  switch (e.kind) {
    case "passed": return "Passed to the team";
    case "appeal_sent": return "Appeal sent";
    case "assigned": { const who = e.agentId ? nameOf(e.agentId) : null; return who ? `${e.auto ? "Auto-assigned" : "Assigned"} to ${who}` : null; }
    case "escalated": return "Escalated to Ecomdy";
    case "sent_back": return "Sent back to partner";
    case "solved": return "Solved";
    case "urgency": return null; // its own line, with the full date (see the chat)
  }
}

function senderName(m: Message, team: Agent[]): string {
  if (m.from === "customer") return "Customer";
  if (m.from === "bot") return "Chatbot";
  return staffName(me, m.agentId, team);
}

/** Read before each message, so the bubble's colour and side are never the only clue. */
const srKind: Record<Message["from"], string> = { customer: "Customer message", bot: "Chatbot message", team: "Staff reply" };

/** Admin view of a chat message: the customer on the left; the chatbot and staff on the right. */
function Bubble({ message, sender, when, isNew }: { message: Message; sender: string; when: string; isNew: boolean }) {
  return (
    <article id={`chat-item-${message.id}`} className={[s.message, s[message.from], isNew && "motion-new"].filter(Boolean).join(" ")}>
      <div className={s.body}>
        <p className={s.sender}>
          <span className="sr-only">{srKind[message.from]}. </span>
          {sender} · <time dateTime={message.sentAt}>{when}</time>
        </p>
        <div className={s.bubble}>
          {message.text}
          {message.attachments && message.attachments.length > 0 && (
            <ul className={s.files} aria-label="Attachments">
              {message.attachments.map((f) => (
                <li key={f.id} className={s.file}><DocIcon />{f.fileName}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {message.from === "bot" && <span className={s.botIcon} aria-hidden="true"><BotIcon /></span>}
      {message.from === "team" && <span className={s.avatar} aria-hidden="true">{initials(sender)}</span>}
    </article>
  );
}

/** "Hoa (you)" → "H", "Hoa · Brightway Ads" → "H". */
const initials = (label: string) => label.trim().charAt(0).toUpperCase();

function BotIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 4v4M9 14h.01M15 14h.01" />
    </svg>
  );
}

function DocIcon() {
  return (
    <svg className={s.fileIcon} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
    </svg>
  );
}

function EscalateModal({ open, onClose, onEscalate }: { open: boolean; onClose: () => void; onEscalate: (note: string) => Promise<void> }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  async function submit() {
    if (!note.trim()) { setError("Add a note so Ecomdy knows what to check."); return; }
    setBusy(true);
    setError(null);
    try {
      await onEscalate(note.trim());
      setNote("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Escalate to Ecomdy"
      onClose={() => { setError(null); onClose(); }}
      actions={
        <>
          <Button variant="secondary" onClick={() => { setError(null); onClose(); }}>Cancel</Button>
          <WorkButton loading={busy} loadingLabel="Escalating…" onClick={submit}>Escalate</WorkButton>
        </>
      }
    >
      <p>Ecomdy takes over and replies in the customer's chat. You can still view the request and add internal notes.</p>
      <label htmlFor={id} className="admin-label">Note for Ecomdy (required)</label>
      <textarea
        id={id}
        className={s.modalText}
        rows={4}
        value={note}
        onChange={(e) => { setNote(e.target.value); setError(null); }}
        placeholder="What's the problem, and what have you already checked?"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && <p id={`${id}-error`} className={s.modalError} role="alert">⚠ {error}</p>}
    </Modal>
  );
}

/**
 * After Solve: "Add this answer to the chatbot?" Both boxes are editable and pre-filled
 * (the customer's question + the latest real reply), so the admin can make it work for any customer.
 */
function BotAnswerModal({ open, question, answer, onClose, onAdd }: {
  open: boolean; question: string; answer: string; onClose: () => void;
  onAdd: (values: { question: string; answer: string }, saved: () => Promise<void>) => Promise<void>;
}) {
  const [q, setQ] = useState(question);
  const [a, setA] = useState(answer);
  const work = useWork();
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  // Fill the boxes again each time the modal opens.
  useEffect(() => {
    if (!open) return;
    setQ(question);
    setA(answer);
    setError(null);
  }, [open, question, answer]);

  async function add() {
    if (!q.trim()) { setError("Add the question customers ask."); return; }
    if (!a.trim()) { setError("Write the answer the chatbot should give."); return; }
    setError(null);
    try { await work.run((saved) => onAdd({ question: q.trim(), answer: a.trim() }, saved)); } catch (e) { setError(errorText(e)); }
  }

  return (
    <Modal
      open={open}
      title="Add this answer to the chatbot?"
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>Not now</Button>
          <WorkButton phase={work.phase} loadingLabel="Adding…" doneLabel="Added" onClick={add}>Add to chatbot answers</WorkButton>
        </>
      }
    >
      <p>Next time a customer asks this, the chatbot can answer it straight away.</p>
      <label htmlFor={`${id}-q`} className="admin-label">Customer asks</label>
      <textarea id={`${id}-q`} className={s.modalText} rows={2} value={q}
        onChange={(e) => { setQ(e.target.value); setError(null); }} />
      <label htmlFor={`${id}-a`} className="admin-label">Chatbot answers</label>
      <textarea id={`${id}-a`} className={s.modalText} rows={4} value={a}
        onChange={(e) => { setA(e.target.value); setError(null); }}
        aria-describedby={`${id}-hint`} />
      <p id={`${id}-hint`} className={s.modalHint}>Write it so it works for any customer</p>
      {error && <p className={s.modalError} role="alert">⚠ {error}</p>}
    </Modal>
  );
}

function Loading({ backTo, listName }: { backTo: string; listName: string }) {
  return (
    <main className={s.page} aria-busy="true">
      <BackLink to={backTo} label={listName} />
      <div className={s.skeleton} aria-hidden="true">
        <span className={s.bar} style={{ width: "40%", height: 28 }} />
        <span className={s.bar} style={{ width: "60%" }} />
        <div className={s.columns}>
          <div className={s.main}>
            <span className={s.bar} style={{ height: 64 }} />
            <span className={s.bar} style={{ height: 240 }} />
          </div>
          <div className={s.side}>
            <span className={s.bar} style={{ height: 80 }} />
            <span className={s.bar} style={{ height: 200 }} />
          </div>
        </div>
      </div>
      <p className="sr-only" role="status">Loading request…</p>
    </main>
  );
}
