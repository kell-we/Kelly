/**
 * Accounts: who can sign in to the admin (Ecomdy staff and partners), their role, and who the Team leader is.
 *
 * Every rule is checked here, in the action, on the person as they are right now. Hiding a button is only a courtesy.
 * - Only an active Ecomdy Admin can use any of this. Nobody can turn off, remove or change the role of themselves.
 * - Two types of account: Ecomdy staff, and Partner (one company, no role). The type and company never change.
 * - Two roles, for Ecomdy staff only: Admin and Agent. Team leader is an extra job one active person has (lib/owners).
 * - The Team leader can't be turned off or removed: choose a new one first.
 * - There is always at least one active Admin. Two accounts never share an email.
 * - Someone who is turned off or removed owns no open requests: they're auto-assigned to the others in the same
 *   company. A partner with nobody active left: they're escalated to Ecomdy (lib/store).
 *
 * In memory only, like the fake api: reloading the page resets it. No real emails are sent.
 */
import { api } from "./adminApi";
import type { Agent, Conversation, ID } from "@shared/types";
import { logEvent } from "./chatEvents";
import { me } from "./me";
import { autoAssign, hasActivePartner, isWork, leaderId, ownerOf, setLeader, setStaff, syncOwners } from "./owners";
import { renameSession } from "./session";
import { isActiveMember, isRemoved, markRemoved } from "./settings";
import { autoEscalateAndAssign, changed, everyRequest } from "./store";

export type Role = "admin" | "agent";
export type NewAccount = { firstName: string; email: string } & ({ type: "ecomdy"; role: Role } | { type: "partner"; partnerId: ID });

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
  { id: nextId++, at: daysAgo(6), text: "Linh created an account for Lan (Brightway Ads)" },
  { id: nextId++, at: daysAgo(21), text: "Linh created an account for Vy (Nova Growth)" },
  { id: nextId++, at: daysAgo(22), text: "Linh created an account for Tuan (Nova Growth)" },
];

/** What happened to the accounts, newest first. */
export const accountHistory = (): readonly AccountEvent[] => history;

function record(by: Agent, what: string) {
  history = [{ id: nextId++, at: new Date().toISOString(), text: `${by.firstName} ${what}` }, ...history];
}

// ---------- Checks ----------

/** Everyone with an account, both types (removed people are gone, turned-off ones are still here), and the signed-in Admin. Throws for anyone else. */
async function asAdmin(): Promise<{ all: Agent[]; admin: Agent }> {
  const all = (await api.listAgents()).filter((a) => !isRemoved(a.id));
  const admin = all.find((a) => a.id === me.agentId);
  if (me.side !== "ecomdy" || admin?.team !== "ecomdy" || admin.role !== "admin" || !isActiveMember(admin)) throw new Error("Only an Admin can manage accounts.");
  return { all, admin };
}

export const listAccounts = async (): Promise<Agent[]> => (await asAdmin()).all;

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
  if (!all.some((a) => a.id !== without && a.team === "ecomdy" && a.role === "admin" && isActiveMember(a))) {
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
  const all = await everyRequest();
  syncOwners(all); // so "least busy" counts every request
  return all.filter((c) => isWork(c) && ownerOf(c).agentId === id);
}

/** How many open requests this person owns, and how many of them are appeals. */
export async function countOpenRequests(id: ID): Promise<{ all: number; appeals: number }> {
  await asAdmin();
  const open = await openRequestsOf(id);
  return { all: open.length, appeals: open.filter((c) => c.appealId).length };
}

/** Where the open requests of someone who left went. */
export interface HandOver {
  /** To others in the same company, appeals included. */
  moved: number;
  /** To Ecomdy, because nobody active is left at the partner. */
  escalated: { requests: number; appeals: number };
}

/**
 * Someone just left: their open requests go to the least busy of the others in the same company. A partner with nobody
 * active left: lib/store sends them to Ecomdy, appeals included.
 */
async function handOver(open: Conversation[], from: Agent): Promise<HandOver> {
  await refreshStaff();
  if (from.partnerId && !hasActivePartner(from.partnerId)) {
    const after = await autoEscalateAndAssign(await api.listAgents(), await everyRequest());
    const ids = new Set(open.map((c) => c.id));
    const went = after.filter((c) => ids.has(c.id) && c.handledBy === "ecomdy");
    const appeals = went.filter((c) => c.appealId).length;
    return { moved: 0, escalated: { requests: went.length - appeals, appeals } };
  }
  for (const c of open) {
    const owner = autoAssign(c, from.id);
    logEvent(c.id, { kind: "assigned", at: new Date().toISOString(), agentId: owner.agentId, auto: true });
  }
  return { moved: open.length, escalated: { requests: 0, appeals: 0 } };
}

/** Is this the last active person at their partner? Then turning them off sends the partner's open requests to Ecomdy. */
export const isLastOfPartner = (all: Agent[], a: Agent) =>
  a.partnerId !== null && isActiveMember(a) && !all.some((x) => x.id !== a.id && x.partnerId === a.partnerId && isActiveMember(x));

// ---------- Actions ----------

export const accounts = {
  /** The new person shows as Invited until their first sign-in. A partner has a company and no role; Ecomdy staff the other way round. */
  async create(input: NewAccount): Promise<Agent> {
    const { all, admin } = await asAdmin();
    const firstName = checkName(input.firstName);
    const email = input.email.trim().toLowerCase();
    if (!isEmail(email)) throw new Error("Enter a full email, like name@company.com.");
    if (all.some((a) => a.email?.toLowerCase() === email)) throw new Error("This email already has an account.");
    const company = input.type === "partner" ? (await api.listPartners()).find((p) => p.id === input.partnerId) : null;
    if (company === undefined) throw new Error("Choose the partner's company.");
    if (input.type === "ecomdy" && input.role !== "admin" && input.role !== "agent") throw new Error("Choose a role.");
    const a = await api.createAgent(input.type === "partner"
      ? { firstName, email, partnerId: input.partnerId }
      : { firstName, email, partnerId: null, role: input.role });
    record(admin, `created an account for ${a.firstName}${company ? ` (${company.name})` : ""}`);
    changed();
    return a;
  },

  /** Name, and for Ecomdy staff the role and the Team leader job, in one save. Type and company never change. Everything is checked before anything changes. */
  async edit(id: ID, next: { firstName: string; role?: Role; leader?: boolean }): Promise<Agent> {
    const { all, admin } = await asAdmin();
    const a = find(all, id);
    const firstName = checkName(next.firstName);
    if (a.team === "partner" && (next.role || next.leader)) throw new Error("A partner can't be an Admin, an Agent or the Team leader.");
    const role = next.role ?? a.role;
    const newRole = role !== a.role;
    const newLeader = next.leader === true && leaderId() !== id;
    if (newRole && id === me.agentId) throw new Error("You can't change your own role. Ask another Admin.");
    if (newRole && role === "agent") checkAdminLeft(all, id);
    if (newLeader && !isActiveMember(a)) {
      throw new Error(a.status === "off" ? "Turn on this account first." : "They need to sign in once first.");
    }
    if (next.leader === false && leaderId() === id) throw new Error("Choose a new Team leader first.");

    const updated = await api.updateAgent(id, a.team === "partner" ? { firstName } : { firstName, role });
    if (firstName !== a.firstName) {
      record(admin, `changed ${id === me.agentId ? "their own name" : `${a.firstName}'s name`} to ${firstName}`);
      if (id === me.agentId) renameSession(firstName);
    }
    const by = id === me.agentId ? updated : admin;
    if (newRole) record(by, `made ${firstName} an ${role === "admin" ? "Admin" : "Agent"}`);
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

  /** They can't sign in and get no new requests. Returns where their open requests went. */
  async turnOff(id: ID): Promise<HandOver> {
    const { all, admin } = await asAdmin();
    const a = find(all, id);
    if (a.status === "off") throw new Error("This account is already off.");
    if (a.status === "invited") throw new Error(`${a.firstName} hasn't signed in yet. Remove the account instead.`);
    checkCanLeave(all, a);
    const open = await openRequestsOf(id);
    await api.updateAgent(id, { status: "off" });
    const went = await handOver(open, a);
    record(admin, `turned off ${a.firstName}'s account`);
    changed();
    return went;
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

  /** Gone for good. Their old messages keep their name. Returns where their open requests went. */
  async remove(id: ID): Promise<HandOver> {
    const { all, admin } = await asAdmin();
    const a = find(all, id);
    checkCanLeave(all, a);
    const open = await openRequestsOf(id);
    markRemoved(id);
    const went = await handOver(open, a);
    record(admin, `removed ${a.firstName}`);
    changed();
    return went;
  },
};
