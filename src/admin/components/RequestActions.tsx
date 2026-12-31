import { useRef, useState, type ReactNode } from "react";
import type { Agent, Conversation, ID } from "@shared/types";
import { assignRequests, can, setUrgency, showError, solveRequests } from "../lib/actions";
import { requests } from "../lib/store";
import { KEYS } from "../lib/keys";
import { useSolving, type SolvePhase } from "../lib/solving";
import { me } from "../lib/me";
import { ownerOf } from "../lib/owners";
import { isActiveMember } from "../lib/settings";
import { hoursFor, hoursLabel, urgencyLabel, urgencyOf, urgencyOrder } from "../lib/urgencyRules";
import { HandOffModal, type HandOff } from "./HandOffModal";
import { icons } from "./icons";
import { Menu, type MenuAt, type MenuItem } from "./Menu";
import { ReassignModal } from "./ReassignModal";
import { showToast } from "./Toasts";
import { UrgencyPill } from "./UrgencyPill";

/**
 * The pickers, menus and reason dialogs behind every request action (rules and Undo: lib/actions). A page calls
 * useRequestActions once, renders `ui` once, and opens things from anywhere: row cells, hover buttons, the row menu
 * (the same one for right-click and ⋯), the bulk bar, the preview panel, the Properties panel, Ctrl+K and shortcuts.
 * Picking an urgency changes it at once (toast with Undo). Reassign (new owner + reason, team leader only) opens from the
 * row menu and from the link next to Owner in the Properties panel. Escalate to Ecomdy / Send back to partner (note
 * required) open from the row menu and the request page.
 */
type Open =
  | { kind: "urgency"; cs: Conversation[]; at: MenuAt }
  | { kind: "row"; c: Conversation; at: MenuAt; open: () => void; preview?: () => void };

export interface RequestActions {
  pickUrgency: (cs: Conversation[], at: MenuAt) => void;
  /** The Reassign dialog: new owner + reason. */
  reassign: (c: Conversation) => void;
  /** The Escalate / Send back dialog. */
  handOff: (kind: HandOff, c: Conversation) => void;
  solve: (cs: Conversation[], skipped?: number) => void;
  rowMenu: (c: Conversation, at: MenuAt, go: { open: () => void; preview?: () => void }) => void;
  /** The request whose menu or picker is open: its row stays highlighted, with its buttons showing. */
  menuFor: ID | null;
  /** The ⋯ menu itself is open on it (not a picker). */
  rowMenuFor: ID | null;
  closeMenu: () => void;
  /** Ids being solved right now (their buttons wait), and where each one's row animation is. */
  busy: ReadonlyMap<ID, SolvePhase>;
  ui: ReactNode;
}

export const under = (el: Element): MenuAt => ({ rect: el.getBoundingClientRect() });
/** Under the button that opened it, right edges lined up (⋯). */
export const underRight = (button: HTMLElement): MenuAt => ({ rect: button.getBoundingClientRect(), button });

export function useRequestActions(team: Agent[], { onSolved, onChanged, onEscalated, onSentBack }: {
  onSolved?: (ids: ID[]) => void; onChanged?: () => void;
  /** The request as it is now: with Ecomdy, so the partner can only read it. */
  onEscalated?: (c: Conversation) => void;
  /** Ecomdy can't see the request any more. */
  onSentBack?: () => void;
} = {}): RequestActions {
  const [menu, setMenu] = useState<Open | null>(null);
  const [ask, setAsk] = useState<Conversation | null>(null);
  const [hand, setHand] = useState<{ kind: HandOff; c: Conversation } | null>(null);
  const busy = useSolving();
  // The dialog keeps its last request while it fades out.
  const lastOwner = useRef<Conversation | null>(null);
  if (ask) lastOwner.current = ask;
  const o = lastOwner.current;
  const lastHand = useRef<{ kind: HandOff; c: Conversation } | null>(null);
  if (hand) lastHand.current = hand;
  const h = lastHand.current;

  const people = team.filter(isActiveMember);
  const pickUrgency = (cs: Conversation[], at: MenuAt) => {
    const ok = cs.filter((c) => can(c).urgency && !busy.has(c.id));
    if (ok.length) setMenu({ kind: "urgency", cs: ok, at });
  };
  const solve = async (asked: Conversation[], skipped = 0) => {
    const cs = asked.filter((c) => !busy.has(c.id));
    if (!cs.length) return;
    const ok = cs.filter((c) => can(c).solve && !can(c).solveOff);
    if (!ok.length) { showError(new Error("Reply to the customer first, then solve it.")); return; }
    const ids = await solveRequests(ok, skipped);
    if (ids.length) onSolved?.(ids);
  };

  function items(m: Open): MenuItem[] {
    if (m.kind === "urgency") {
      const has = m.cs.map((c) => urgencyOf(c).urgency);
      return urgencyOrder.map((x) => ({
        id: x, label: urgencyLabel[x], view: <UrgencyPill urgency={x} dot body />, note: `reply within ${hoursLabel(hoursFor(x))}`,
        checked: has.every((h) => h === x),
        onPick: () => { const cs = m.cs.filter((_, i) => has[i] !== x); if (cs.length) { setUrgency(cs, x); onChanged?.(); } },
      }));
    }
    const allowed = can(m.c);
    const list: MenuItem[] = [{ id: "open", label: "Open", icon: icons.open, hint: "Enter", onPick: m.open }];
    if (m.preview) list.push({ id: "preview", label: "Preview", icon: icons.preview, hint: KEYS.preview, onPick: m.preview });
    const start = list.length;
    if (allowed.urgency) list.push({ id: "urgency", label: "Change urgency…", icon: icons.urgency, hint: KEYS.urgency, onPick: () => pickUrgency([m.c], m.at) });
    if (allowed.reassign) list.push({ id: "reassign", label: "Reassign…", icon: icons.owner, onPick: () => setAsk(m.c) });
    if (allowed.escalate) list.push({ id: "escalate", label: "Escalate to Ecomdy…", icon: icons.handOff, onPick: () => setHand({ kind: "escalate", c: m.c }) });
    if (allowed.sendBack) list.push({ id: "send-back", label: "Send back to partner…", icon: icons.handOff, onPick: () => setHand({ kind: "sendBack", c: m.c }) });
    if (allowed.solve) list.push({ id: "solve", label: "Solve", icon: icons.solve, hint: KEYS.solve, off: allowed.solveOff && "Reply first", onPick: () => { void solve([m.c]); } });
    if (list[start]) list[start].line = true;
    return list;
  }

  const ui = (
    <>
      {menu && (
        <Menu key={menu.kind} at={menu.at} items={items(menu)} onClose={() => setMenu(null)}
          label={menu.kind === "urgency" ? (menu.cs.length > 1 ? `Change urgency of ${menu.cs.length} requests` : "Change urgency") : `Request #${menu.c.id}`} />
      )}
      {o && (
        <ReassignModal
          open={ask !== null} people={people} meId={me.agentId} currentId={ownerOf(o).agentId}
          onClose={() => setAsk(null)}
          onSave={async (agentId, reason) => {
            await assignRequests([o], agentId, people.find((a) => a.id === agentId)?.firstName ?? "them", reason);
            setAsk(null);
            onChanged?.();
          }}
        />
      )}
      {h && (
        <HandOffModal kind={h.kind} open={hand !== null} onClose={() => setHand(null)}
          onSend={async (note) => {
            if (h.kind === "escalate") onEscalated?.(await requests.escalate(h.c, note)); else await requests.sendBack(h.c, note);
            setHand(null);
            showToast({ kind: "ok", content: h.kind === "escalate" ? `#${h.c.id} is with Ecomdy now. You can still read it.` : `#${h.c.id} is back with the partner.` });
            onChanged?.();
            if (h.kind === "sendBack") onSentBack?.();
          }} />
      )}
    </>
  );
  return {
    pickUrgency, solve, busy, ui,
    reassign: (c) => { if (can(c).reassign) setAsk(c); },
    handOff: (kind, c) => { if (can(c)[kind]) setHand({ kind, c }); },
    rowMenu: (c, at, go) => setMenu({ kind: "row", c, at, ...go }),
    closeMenu: () => setMenu(null),
    menuFor: !menu ? null : menu.kind === "row" ? menu.c.id : menu.cs.length === 1 ? menu.cs[0].id : null,
    rowMenuFor: menu?.kind === "row" ? menu.c.id : null,
  };
}
