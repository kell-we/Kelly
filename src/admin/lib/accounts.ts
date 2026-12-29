/**
 * Accounts: who can sign in to the admin, their role, and who the Team leader is.
 *
 * Every rule is checked here, in the action, on the person as they are right now. Hiding a button is only a courtesy.
 * - Only an active Admin can use any of this. Nobody can turn off, remove or change the role of themselves.
 * - Two roles: Admin and Agent. Team leader is an extra job one active person has (lib/owners).
 * - The Team leader can't be turned off or removed: choose a new one first.
 * - There is always at least one active Admin. Two accounts never share an email.
 * - Someone who is turned off or removed owns no open requests: they're auto-assigned to the others.
 *
 * In memory only, like the fake api: reloading the page resets it. No real emails are sent.
 */
import { api } from "./adminApi";
import type { Agent, Conversation, ID } from "@shared/types";
import { logEvent } from "./chatEvents";
import { me } from "./me";
import { autoAssign, isWork, leaderId, ownerOf, setLeader, setStaff, syncOwners } from "./owners";
import { renameSession } from "./session";
import { isActiveMember, isRemoved, markRemoved } from "./settings";
import { changed, withLocal } from "./store";

export type Role = "admin" | "agent";

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
/** Longest name the forms and actions take. */
export const NAME_MAX = 40;

// ---------- Account history ----------

export interface AccountEvent {
  id: number;
  at: string;
  /** "Linh made Minh an Admin": the names as they were at that moment. */
  text: string;
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();
let nextId = 1;
/** Newest first. Starts with a few made-up steps that match the sample accounts. */
let history: AccountEvent[] = [
  { id: nextId++, at: daysAgo(6), text: "Linh created an account for Lan" },
  { id: nextId++, at: daysAgo(21), text: "Linh created an account for Vy" },
  { id: nextId++, at: daysAgo(22), text: "Linh created an account for Tuan" },
];

/** What happened to the accounts, newest first. */
export const accountHistory = (): readonly AccountEvent[] => history;

function record(by: Agent, what: string) {
  history = [{ id: nextId++, at: new Date().toISOString(), text: `${by.firstName} ${what}` }, ...history];
}

// ---------- Checks ----------

/** Everyone with an account (removed people are gone, turned-off ones are still here). */
export async function listAccounts(): Promise<Agent[]> {
  return (await api.listTeam(me)).filter((a) => !isRemoved(a.id));
}

/** The accounts now, and the signed-in Admin. Throws for anyone else. */
async function asAdmin(): Promise<{ all: Agent[]; admin: Agent }> {
  const all = await listAccounts();
  const admin = all.find((a) => a.id === me.agentId);
  if (admin?.role !== "admin" || !isActiveMember(admin)) throw new Error("Only an Admin can manage accounts.");
  return { all, admin };
}

function find(all: Agent[], id: ID): Agent {
  const a = all.find((x) => x.id === id);
  if (!a) throw new Error("This account doesn't exist any more.");
  return a;
}

function checkName(name: string): string {
  const value = name.trim();
  if (!value) throw new Error("Enter their name.");
  if (value.length > NAME_MAX) throw new Error(`Use ${NAME_MAX} characters or fewer.`);
  return value;
}

/** Would there still be an active Admin without this person? */
function checkAdminLeft(all: Agent[], without: ID) {
  if (!all.some((a) => a.id !== without && a.role === "admin" && isActiveMember(a))) {
    throw new Error("There must be at least one active Admin.");
  }
}

/** Why this person can't be turned off or removed, or null. `note`: next to the menu item. `text`: the full sentence. */
export function whyNotLeave(a: Agent): { note: string; text: string } | null {
  if (a.id === me.agentId) return { note: "This is you", text: "You can't turn off or remove your own account." };
  if (a.id === leaderId()) return { note: "Team leader", text: `${a.firstName} is the Team leader. Choose a new one first.` };
  return null;
}

function checkCanLeave(all: Agent[], a: Agent) {
  const why = whyNotLeave(a);
  if (why) throw new Error(why.text);
  checkAdminLeft(all, a.id);
}

/** Auto-assign must know the new list of people at once. */
const refreshStaff = async () => setStaff(await api.listAgents());

async function openRequestsOf(id: ID): Promise<Conversation[]> {
  const all = (await api.listConversations(me)).map(withLocal);
  syncOwners(all); // so "least busy" counts every request
  return all.filter((c) => isWork(c) && ownerOf(c).agentId === id);
}

/** How many open requests this person owns. */
export const countOpenRequests = async (id: ID) => (await openRequestsOf(id)).length;

/** Someone just left: their open requests go to the least busy of the others. */
async function handOver(open: Conversation[], from: ID) {
  await refreshStaff();
  for (const c of open) {
    const owner = autoAssign(c, from);
    logEvent(c.id, { kind: "assigned", at: new Date().toISOString(), agentId: owner.agentId, auto: true });
  }
}

// ---------- Actions ----------

export const accounts = {
  /** The new person shows as Invited until their first sign-in. */
  async create(input: { firstName: string; email: string; role: Role }): Promise<Agent> {
    const { all, admin } = await asAdmin();
    const firstName = checkName(input.firstName);
    const email = input.email.trim().toLowerCase();
    if (!isEmail(email)) throw new Error("Enter an email like name@ecomdy.example.");
    if (all.some((a) => a.email?.toLowerCase() === email)) throw new Error("This email already has an account.");
    const a = await api.createAgent({ firstName, email, role: input.role });
    record(admin, `created an account for ${a.firstName}`);
    changed();
    return a;
  },

  /** Name, role and the Team leader job, in one save. Everything is checked before anything changes. */
  async edit(id: ID, next: { firstName: string; role: Role; leader: boolean }): Promise<Agent> {
    const { all, admin } = await asAdmin();
    const a = find(all, id);
    const firstName = checkName(next.firstName);
    const newRole = next.role !== a.role;
    const newLeader = next.leader && leaderId() !== id;
    if (newRole && id === me.agentId) throw new Error("You can't change your own role. Ask another Admin.");
    if (newRole && next.role === "agent") checkAdminLeft(all, id);
    if (newLeader && !isActiveMember(a)) {
      throw new Error(a.status === "off" ? "Turn on this account first." : "They need to sign in once first.");
    }
    if (!next.leader && leaderId() === id) throw new Error("Choose a new Team leader first.");

    const updated = await api.updateAgent(id, { firstName, role: next.role });
    if (firstName !== a.firstName) {
      record(admin, `changed ${id === me.agentId ? "their own name" : `${a.firstName}'s name`} to ${firstName}`);
      if (id === me.agentId) renameSession(firstName);
    }
    const by = id === me.agentId ? updated : admin;
    if (newRole) record(by, `made ${firstName} an ${next.role === "admin" ? "Admin" : "Agent"}`);
    if (newLeader) {
      setLeader(id);
      record(by, `made ${id === me.agentId ? "themselves" : firstName} the Team leader`);
    }
    await refreshStaff();
    changed();
    return updated;
  },

  /** Only for people who haven't signed in yet. Prototype: nothing is really sent. */
  async resendInvite(id: ID): Promise<Agent> {
    const { all, admin } = await asAdmin();
    const a = find(all, id);
    if (a.status !== "invited") throw new Error(`${a.firstName} has already signed in.`);
    record(admin, `sent ${a.firstName}'s invite again`);
    changed();
    return a;
  },

  /** They can't sign in and get no new requests. Returns how many open requests moved to others. */
  async turnOff(id: ID): Promise<number> {
    const { all, admin } = await asAdmin();
    const a = find(all, id);
    if (a.status === "off") throw new Error("This account is already off.");
    if (a.status === "invited") throw new Error(`${a.firstName} hasn't signed in yet. Remove the account instead.`);
    checkCanLeave(all, a);
    const open = await openRequestsOf(id);
    await api.updateAgent(id, { status: "off" });
    await handOver(open, id);
    record(admin, `turned off ${a.firstName}'s account`);
    changed();
    return open.length;
  },

  async turnOn(id: ID): Promise<Agent> {
    const { all, admin } = await asAdmin();
    const a = find(all, id);
    if (a.status !== "off") throw new Error("This account is already on.");
    const updated = await api.updateAgent(id, { status: "active" });
    await refreshStaff();
    record(admin, `turned on ${a.firstName}'s account`);
    changed();
    return updated;
  },

  /** Gone for good. Their old messages keep their name. Returns how many open requests moved to others. */
  async remove(id: ID): Promise<number> {
    const { all, admin } = await asAdmin();
    const a = find(all, id);
    checkCanLeave(all, a);
    const open = await openRequestsOf(id);
    markRemoved(id);
    await handOver(open, id);
    record(admin, `removed ${a.firstName}`);
    changed();
    return open.length;
  },
};
