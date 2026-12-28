import { useRef, useState, type ReactNode } from "react";
import type { Agent, Conversation, ID } from "@shared/types";
import { assignRequests, can, setUrgency, showError, solveRequests } from "../lib/actions";
import { KEYS } from "../lib/keys";
import { me } from "../lib/me";
import { openCount, ownerOf } from "../lib/owners";
import { isAway } from "../lib/presence";
import { isActiveMember } from "../lib/settings";
import { hoursFor, hoursLabel, scopeOfRequest, urgencyLabel, urgencyOf, urgencyOrder, type Urgency } from "../lib/urgencyRules";
import { ChangeUrgencyModal } from "./ChangeUrgencyModal";
import { icons } from "./icons";
import { Menu, type MenuAt, type MenuItem } from "./Menu";
import { ReassignModal } from "./ReassignModal";
import { UrgencyPill } from "./UrgencyPill";

/**
 * The pickers, menus and reason dialogs behind every request action (rules and Undo: lib/actions). A page calls
 * useRequestActions once, renders `ui` once, and opens things from anywhere: row cells, hover buttons, the right-click
 * menu, the bulk bar, the preview panel, the Properties panel, Ctrl+K and shortcuts.
 * Picking an urgency or owner in the small picker then asks for the reason in the same dialogs as before.
 */
type Open =
  | { kind: "urgency"; c: Conversation; at: MenuAt }
  | { kind: "owner"; cs: Conversation[]; at: MenuAt }
  | { kind: "row"; c: Conversation; at: MenuAt; open: () => void; preview?: () => void };
type Ask =
  | { kind: "urgency"; c: Conversation; to: Urgency }
  | { kind: "owner"; cs: Conversation[]; to: ID };

export interface RequestActions {
  assignMe: (cs: Conversation[]) => void;
  pickUrgency: (c: Conversation, at: MenuAt) => void;
  pickOwner: (cs: Conversation[], at: MenuAt) => void;
  solve: (cs: Conversation[], skipped?: number) => void;
  rowMenu: (c: Conversation, at: MenuAt, go: { open: () => void; preview?: () => void }) => void;
  /** Ids being solved right now (their buttons wait). */
  busy: ReadonlySet<ID>;
  ui: ReactNode;
}

export const under = (el: Element): MenuAt => ({ rect: el.getBoundingClientRect() });

export function useRequestActions(team: Agent[], { onSolved, onAssigned }: { onSolved?: (ids: ID[]) => void; onAssigned?: () => void } = {}): RequestActions {
  const [menu, setMenu] = useState<Open | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState<ReadonlySet<ID>>(new Set());
  // The dialogs keep their last request while they fade out.
  const lastUrgency = useRef<Extract<Ask, { kind: "urgency" }> | null>(null);
  const lastOwner = useRef<Extract<Ask, { kind: "owner" }> | null>(null);
  if (ask?.kind === "urgency") lastUrgency.current = ask;
  if (ask?.kind === "owner") lastOwner.current = ask;
  const u = lastUrgency.current;
  const o = lastOwner.current;

  const people = team.filter(isActiveMember);
  const assignMe = (cs: Conversation[]) => {
    const mine = cs.filter((c) => can(c).assignMe);
    if (mine.length) setAsk({ kind: "owner", cs: mine, to: me.agentId });
  };
  const pickUrgency = (c: Conversation, at: MenuAt) => { if (can(c).urgency) setMenu({ kind: "urgency", c, at }); };
  const pickOwner = (cs: Conversation[], at: MenuAt) => {
    const ok = cs.filter((c) => can(c).reassign);
    if (ok.length) setMenu({ kind: "owner", cs: ok, at });
  };
  const solve = async (cs: Conversation[], skipped = 0) => {
    const ok = cs.filter((c) => can(c).solve && !can(c).solveOff);
    if (!ok.length) { showError(new Error("Reply to the customer first, then solve it.")); return; }
    setBusy(new Set(ok.map((c) => c.id)));
    try { const ids = await solveRequests(ok, skipped); if (ids.length) onSolved?.(ids); } finally { setBusy(new Set()); }
  };

  function items(m: Open): MenuItem[] {
    if (m.kind === "urgency") {
      const now = urgencyOf(m.c).urgency;
      const scope = scopeOfRequest(m.c);
      return urgencyOrder.map((x) => ({
        id: x, label: urgencyLabel[x], view: <UrgencyPill urgency={x} dot body />, note: `reply within ${hoursLabel(hoursFor(scope, x))}`,
        checked: x === now, onPick: () => { if (x !== now) setAsk({ kind: "urgency", c: m.c, to: x }); },
      }));
    }
    if (m.kind === "owner") {
      const owner = m.cs.length === 1 ? ownerOf(m.cs[0]).agentId : null;
      return people.map((a) => ({
        id: a.id, label: a.id === me.agentId ? `${a.firstName} (you)` : a.firstName, note: `${openCount(a.id)} open`,
        checked: a.id === owner, off: isAway(a.id) && a.id !== me.agentId ? "Away" : undefined,
        onPick: () => { if (a.id !== owner) setAsk({ kind: "owner", cs: m.cs.filter((c) => ownerOf(c).agentId !== a.id), to: a.id }); },
      }));
    }
    const allowed = can(m.c);
    const list: MenuItem[] = [{ id: "open", label: "Open", icon: icons.open, hint: "Enter", onPick: m.open }];
    if (m.preview) list.push({ id: "preview", label: "Preview", icon: icons.preview, hint: KEYS.preview, onPick: m.preview });
    const start = list.length;
    if (allowed.assignMe) list.push({ id: "me", label: "Assign to me", icon: icons.assignMe, hint: KEYS.assignMe, onPick: () => assignMe([m.c]) });
    if (allowed.urgency) list.push({ id: "urgency", label: "Change urgency…", icon: icons.urgency, hint: KEYS.urgency, onPick: () => pickUrgency(m.c, m.at) });
    if (allowed.reassign) list.push({ id: "reassign", label: "Reassign…", icon: icons.reassign, hint: KEYS.reassign, onPick: () => pickOwner([m.c], m.at) });
    if (allowed.solve) list.push({ id: "solve", label: "Solve", icon: icons.solve, hint: KEYS.solve, off: allowed.solveOff && "Reply first", onPick: () => { void solve([m.c]); } });
    if (list[start]) list[start].line = true;
    return list;
  }

  const ui = (
    <>
      {menu && (
        <Menu key={menu.kind} at={menu.at} items={items(menu)} onClose={() => setMenu(null)}
          label={menu.kind === "urgency" ? "Change urgency" : menu.kind === "owner" ? (menu.cs.length > 1 ? `Assign ${menu.cs.length} requests to` : "Reassign to") : `Request #${menu.c.id}`} />
      )}
      {u && (
        <ChangeUrgencyModal
          open={ask?.kind === "urgency"} current={urgencyOf(u.c).urgency} initial={u.to} scope={scopeOfRequest(u.c)}
          onClose={() => setAsk(null)}
          onSave={async (to, reason) => { setAsk(null); setUrgency(u.c, to, reason); }}
        />
      )}
      {o && (
        <ReassignModal
          open={ask?.kind === "owner"} people={people} meId={me.agentId} initialId={o.to} count={o.cs.length}
          currentId={o.cs.length === 1 ? ownerOf(o.cs[0]).agentId : null}
          onClose={() => setAsk(null)}
          onSave={async (agentId, reason) => {
            // Bulk, and another person picked in the dialog: the ones they already own are left alone.
            const cs = o.cs.filter((c) => ownerOf(c).agentId !== agentId);
            await assignRequests(cs, agentId, people.find((a) => a.id === agentId)?.firstName ?? "them", reason);
            setAsk(null);
            onAssigned?.();
          }}
        />
      )}
    </>
  );
  return { assignMe, pickUrgency, pickOwner, solve, rowMenu: (c, at, go) => setMenu({ kind: "row", c, at, ...go }), busy, ui };
}
