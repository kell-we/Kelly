import { useRef, useState, type ReactNode } from "react";
import type { Agent, Conversation, ID } from "@shared/types";
import { assignRequests, can, setUrgency, showError, solveRequests } from "../lib/actions";
import { KEYS } from "../lib/keys";
import { useSolving, type SolvePhase } from "../lib/solving";
import { me } from "../lib/me";
import { openCount, ownerOf } from "../lib/owners";
import { isAway } from "../lib/presence";
import { isActiveMember } from "../lib/settings";
import { hoursFor, hoursLabel, scopeOfRequest, urgencyLabel, urgencyOf, urgencyOrder } from "../lib/urgencyRules";
import { icons } from "./icons";
import { Menu, type MenuAt, type MenuItem } from "./Menu";
import { ReassignModal } from "./ReassignModal";
import { UrgencyPill } from "./UrgencyPill";

/**
 * The pickers, menus and reason dialogs behind every request action (rules and Undo: lib/actions). A page calls
 * useRequestActions once, renders `ui` once, and opens things from anywhere: row cells, hover buttons, the row menu
 * (the same one for right-click and ⋯), the bulk bar, the preview panel, the Properties panel, Ctrl+K and shortcuts.
 * Picking an urgency changes it at once (toast with Undo). Picking an owner then asks for the reason.
 */
type Open =
  | { kind: "urgency"; cs: Conversation[]; at: MenuAt }
  | { kind: "owner"; cs: Conversation[]; at: MenuAt }
  | { kind: "row"; c: Conversation; at: MenuAt; open: () => void; preview?: () => void };
type Ask = { cs: Conversation[]; to: ID };

export interface RequestActions {
  pickUrgency: (cs: Conversation[], at: MenuAt) => void;
  pickOwner: (cs: Conversation[], at: MenuAt) => void;
  /** The Reassign dialog straight away: new owner + reason. */
  reassign: (c: Conversation) => void;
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

export function useRequestActions(team: Agent[], { onSolved, onChanged }: { onSolved?: (ids: ID[]) => void; onChanged?: () => void } = {}): RequestActions {
  const [menu, setMenu] = useState<Open | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const busy = useSolving();
  // The dialog keeps its last request while it fades out.
  const lastOwner = useRef<Ask | null>(null);
  if (ask) lastOwner.current = ask;
  const o = lastOwner.current;

  const people = team.filter(isActiveMember);
  const pickUrgency = (cs: Conversation[], at: MenuAt) => {
    const ok = cs.filter((c) => can(c).urgency && !busy.has(c.id));
    if (ok.length) setMenu({ kind: "urgency", cs: ok, at });
  };
  const pickOwner = (cs: Conversation[], at: MenuAt) => {
    const ok = cs.filter((c) => can(c).reassign);
    if (ok.length) setMenu({ kind: "owner", cs: ok, at });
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
      const scope = scopeOfRequest(m.cs[0]);
      return urgencyOrder.map((x) => ({
        id: x, label: urgencyLabel[x], view: <UrgencyPill urgency={x} dot body />, note: `reply within ${hoursLabel(hoursFor(scope, x))}`,
        checked: has.every((h) => h === x),
        onPick: () => { const cs = m.cs.filter((_, i) => has[i] !== x); if (cs.length) { setUrgency(cs, x); onChanged?.(); } },
      }));
    }
    if (m.kind === "owner") {
      const owner = m.cs.length === 1 ? ownerOf(m.cs[0]).agentId : null;
      return people.map((a) => ({
        id: a.id, label: a.id === me.agentId ? `${a.firstName} (you)` : a.firstName, note: `${openCount(a.id)} open`,
        checked: a.id === owner, off: isAway(a.id) && a.id !== me.agentId ? "Away" : undefined,
        onPick: () => { if (a.id !== owner) setAsk({ cs: m.cs.filter((c) => ownerOf(c).agentId !== a.id), to: a.id }); },
      }));
    }
    const allowed = can(m.c);
    const list: MenuItem[] = [{ id: "open", label: "Open", icon: icons.open, hint: "Enter", onPick: m.open }];
    if (m.preview) list.push({ id: "preview", label: "Preview", icon: icons.preview, hint: KEYS.preview, onPick: m.preview });
    const start = list.length;
    if (allowed.urgency) list.push({ id: "urgency", label: "Change urgency…", icon: icons.urgency, hint: KEYS.urgency, onPick: () => pickUrgency([m.c], m.at) });
    if (allowed.reassign) list.push({ id: "reassign", label: "Reassign…", icon: icons.reassign, hint: KEYS.reassign, onPick: () => pickOwner([m.c], m.at) });
    if (allowed.solve) list.push({ id: "solve", label: "Solve", icon: icons.solve, hint: KEYS.solve, off: allowed.solveOff && "Reply first", onPick: () => { void solve([m.c]); } });
    if (list[start]) list[start].line = true;
    return list;
  }

  const ui = (
    <>
      {menu && (
        <Menu key={menu.kind} at={menu.at} items={items(menu)} onClose={() => setMenu(null)}
          label={menu.kind === "urgency" ? (menu.cs.length > 1 ? `Change urgency of ${menu.cs.length} requests` : "Change urgency") : menu.kind === "owner" ? (menu.cs.length > 1 ? `Reassign ${menu.cs.length} requests to` : "Reassign to") : `Request #${menu.c.id}`} />
      )}
      {o && (
        <ReassignModal
          open={ask !== null} people={people} meId={me.agentId} initialId={o.to} count={o.cs.length}
          currentId={o.cs.length === 1 ? ownerOf(o.cs[0]).agentId : null}
          onClose={() => setAsk(null)}
          onSave={async (agentId, reason) => {
            // Bulk, and another person picked in the dialog: the ones they already own are left alone.
            const cs = o.cs.filter((c) => ownerOf(c).agentId !== agentId);
            await assignRequests(cs, agentId, people.find((a) => a.id === agentId)?.firstName ?? "them", reason);
            setAsk(null);
            onChanged?.();
          }}
        />
      )}
    </>
  );
  return {
    pickUrgency, pickOwner, solve, busy, ui,
    reassign: (c) => { if (can(c).reassign) setAsk({ cs: [c], to: "" }); },
    rowMenu: (c, at, go) => setMenu({ kind: "row", c, at, ...go }),
    closeMenu: () => setMenu(null),
    menuFor: !menu ? null : menu.kind === "row" ? menu.c.id : menu.cs.length === 1 ? menu.cs[0].id : null,
    rowMenuFor: menu?.kind === "row" ? menu.c.id : null,
  };
}
