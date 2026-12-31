/**
 * Accounts: who can sign in to the admin (Ecomdy staff and partners), their role, and who the Team leader is.
 *
 * Every rule is checked here, in the action, on the person as they are right now. Hiding a button is only a courtesy.
 * - An active Ecomdy Admin manages every account. A partner's team leader manages their own company's only: create,
 *   edit a name, resend an invite, turn off, turn on, remove, and give their own job to another active person there.
 *   Everything else (roles, companies) is the Admin's.
 * - Nobody can turn off, remove or change the role of themselves.
 * - Two types of account: Ecomdy staff, and Partner (one company, no role). The type and company never change.
 * - Two roles, for Ecomdy staff only: Admin and Agent. Team leader is an extra job: one person at Ecomdy, and one in each
 *   partner company (lib/owners). An Ecomdy Admin chooses them; a partner's team leader can also hand on their own job, and
 *   stops being one at once. A new company starts with its first team leader, chosen by the Admin.
 * - Ecomdy's Team leader can't be turned off or removed: choose a new one first. A partner's can (by an Ecomdy Admin):
 *   the company then has none until the Admin picks a new one, and the Accounts page says so.
 * - There is always at least one active Admin. Two accounts never share an email.
 * - Someone who is turned off or removed owns no open requests: they're auto-assigned to the others in the same
 *   company. A partner with nobody active left: they're escalated to Ecomdy (lib/store).
 *
 * In memory only, like the fake api: reloading the page resets it. No real emails are sent.
 */
import { api } from "./adminApi";
import type { Agent, Conversation, ID, Partner } from "@shared/types";
import { logEvent } from "./chatEvents";
import { me } from "./me";
import { autoAssign, hasActivePartner, isTeamLeader, isWork, leaderId, ownerOf, setLeader, setStaff, syncOwners } from "./owners";
import { ECOMDY_TEAM } from "./requests";
import { renameSession } from "./session";
import { isActiveMember, isRemoved, markRemoved } from "./settings";
import { autoEscalateAndAssign, changed, everyRequest } from "./store";

export type Role = "admin" | "agent";
export type NewAccount = { firstName: string; email: string } & ({ type: "ecomdy"; role: Role } | { type: "partner"; partnerId: ID } | { type: "partner"; /** A new company: this person is its first team leader. */ newCompany: string });

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
/** Longest name the forms and actions take. */
export const NAME_MAX = 40;
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// ---------- Account history ----------

export interface AccountEvent {
  id: number;
  at: string;
  /** "Linh made Minh an Admin": the names as they were at that moment. */
  text: string;
  /** Who did it, for the avatar. For a partner, Ecomdy staff are only "Support Center". */
  by: { id: ID; name: string };
}

interface StoredEvent {
  id: number;
  at: string;
  /** First name at that moment. A partner sees "Support Center" for Ecomdy staff. */
  by: string;
  byId: ID;
  byEcomdy: boolean;
  what: string;
  /** Whose account it was about: a partner's id, or null for Ecomdy's. A partner only sees its own. */
  partnerId: ID | null;
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();
let nextId = 1;
/** Newest first. Starts with a few made-up steps that match the sample accounts. */
let history: StoredEvent[] = [
  { id: nextId++, at: daysAgo(6), by: "Linh", byId: "a-linh", byEcomdy: true, what: "created an account for Lan (Brightway Ads)", partnerId: "pt-bright" },
  { id: nextId++, at: daysAgo(21), by: "Linh", byId: "a-linh", byEcomdy: true, what: "created an account for Vy (Nova Growth)", partnerId: "pt-nova" },
  { id: nextId++, at: daysAgo(22), by: "Linh", byId: "a-linh", byEcomdy: true, what: "created an account for Tuan (Nova Growth)", partnerId: "pt-nova" },
];

/** What happened to the accounts the signed-in person manages, newest first. */
export async function accountHistory(): Promise<AccountEvent[]> {
  const { company } = await asManager();
  const name = company && (await api.listPartners()).find((p) => p.id === company)?.name;
  // Their history is only about their own company, so its name isn't repeated.
  const short = (what: string) => (name ? what.replace(`the partner company ${name}`, "your company").replace(` (${name})`, "").replace(` of ${name}`, "") : what);
  return history
    .filter((e) => company === null || e.partnerId === company)
    .map((e) => {
      const by = company !== null && e.byEcomdy ? { id: "support", name: "Support Center" } : { id: e.byId, name: e.by };
      return { id: e.id, at: e.at, text: `${by.name} ${short(e.what)}`, by };
    });
}

function record(by: Agent, what: string, partnerId: ID | null) {
  history = [{ id: nextId++, at: new Date().toISOString(), by: by.firstName, byId: by.id, byEcomdy: by.team === "ecomdy", what, partnerId }, ...history];
}

// ---------- Checks ----------

interface Manager {
  /** The accounts they manage: everyone, or only their own company's. Turned-off people are in it, removed ones aren't. */
  all: Agent[];
  /** Every account, to check that an email is free. */
  everyone: Agent[];
  by: Agent;
  /** null = an Ecomdy Admin. A partner's id = that company's team leader. */
  company: ID | null;
}

/** The signed-in person, if they manage accounts. Throws for anyone else. */
async function asManager(): Promise<Manager> {
  const everyone = (await api.listAgents()).filter((a) => !isRemoved(a.id));
  const by = everyone.find((a) => a.id === me.agentId);
  if (by && isActiveMember(by)) {
    if (me.side === "ecomdy" && by.team === "ecomdy" && by.role === "admin") return { all: everyone, everyone, by, company: null };
    if (me.side === "partner" && by.partnerId === me.partnerId && isTeamLeader(me)) {
      return { all: everyone.filter((a) => a.partnerId === by.partnerId), everyone, by, company: by.partnerId };
    }
  }
  throw new Error("Only an Admin can manage accounts.");
}

/** The accounts the signed-in person manages. */
export const listAccounts = async (): Promise<Agent[]> => (await asManager()).all;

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

/** Why this person can't be turned off or removed, or null. The Edit window shows it. */
export function whyNotLeave(a: Agent): string | null {
  if (a.id === me.agentId) return "You can't turn off or remove your own account.";
  if (a.team === "ecomdy" && a.id === leaderId()) return `${a.firstName} is the Team leader. Choose a new one first.`;
  return null;
}

function checkCanLeave(all: Agent[], a: Agent) {
  const why = whyNotLeave(a);
  if (why) throw new Error(why);
  if (a.team === "ecomdy") checkAdminLeft(all, a.id);
}

/** A partner's team leader just left: the job is free until an Ecomdy Admin picks someone. */
function freeLeader(a: Agent) {
  if (a.partnerId && leaderId(a.partnerId) === a.id) setLeader(a.partnerId, "");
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
  find((await asManager()).all, id);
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
  /**
   * The new person shows as Invited until their first sign-in. A partner has a company and no role; Ecomdy staff the
   * other way round. An Ecomdy Admin can start a new company: this person is its first team leader.
   */
  async create(input: NewAccount): Promise<Agent> {
    const { everyone, by, company: own } = await asManager();
    if (own !== null && !(input.type === "partner" && "partnerId" in input && input.partnerId === own)) {
      throw new Error("You can only create accounts for your own company.");
    }
    const firstName = checkName(input.firstName);
    const email = input.email.trim().toLowerCase();
    if (!isEmail(email)) throw new Error("Enter a full email, like name@company.com.");
    if (everyone.some((a) => a.email?.toLowerCase() === email)) throw new Error("This email already has an account.");
    if (input.type === "ecomdy") {
      if (input.role !== "admin" && input.role !== "agent") throw new Error("Choose a role.");
      const a = await api.createAgent({ firstName, email, partnerId: null, role: input.role });
      record(by, `created an account for ${firstName}`, null);
      changed();
      return a;
    }
    const partners = await api.listPartners();
    let company: Partner | undefined;
    const isNew = "newCompany" in input;
    if (isNew) {
      const name = input.newCompany.trim();
      if (!name) throw new Error("Enter the company's name.");
      if (name.length > NAME_MAX) throw new Error(`Use ${NAME_MAX} characters or fewer for the company.`);
      if (sameText(name, ECOMDY_TEAM) || partners.some((p) => sameText(p.name, name))) throw new Error("This company already exists. Choose it from the list.");
      company = await api.createPartner({ name });
      record(by, `added the partner company ${name}`, company.id);
    } else company = partners.find((p) => p.id === input.partnerId);
    if (!company) throw new Error("Choose the partner's company.");
    const a = await api.createAgent({ firstName, email, partnerId: company.id });
    record(by, `created an account for ${firstName} (${company.name})`, company.id);
    if (isNew) {
      setLeader(company.id, a.id);
      record(by, `made ${firstName} the team leader of ${company.name}`, company.id);
    }
    changed();
    return a;
  },

  /** Name, the team leader job, and for Ecomdy staff the role, in one save. A partner's team leader: names, and giving their job to someone else there. Type, email and company never change. Everything is checked before anything changes. */
  async edit(id: ID, next: { firstName: string; role?: Role; leader?: boolean }): Promise<Agent> {
    const { all, by: manager, company: own } = await asManager();
    if (own !== null && next.role !== undefined) throw new Error("You can't change roles.");
    const a = find(all, id); // a partner's team leader only finds their own company's people
    const firstName = checkName(next.firstName);
    if (a.team === "partner" && next.role) throw new Error("A partner has no role.");
    const company = a.partnerId ? (await api.listPartners()).find((p) => p.id === a.partnerId)?.name ?? "their company" : null;
    const role = next.role ?? a.role;
    const newRole = role !== a.role;
    const newLeader = next.leader === true && leaderId(a.partnerId) !== id;
    if (newRole && id === me.agentId) throw new Error("You can't change your own role. Ask another Admin.");
    if (newRole && role === "agent") checkAdminLeft(all, id);
    if (newLeader && !isActiveMember(a)) {
      throw new Error(a.status === "off" ? "Turn on this account first." : "They need to sign in once first.");
    }
    if (next.leader === false && leaderId(a.partnerId) === id) throw new Error("Choose a new team leader first.");

    const updated = await api.updateAgent(id, a.team === "partner" ? { firstName } : { firstName, role });
    if (firstName !== a.firstName) {
      record(manager, `changed ${id === me.agentId ? "their own name" : `${a.firstName}'s name`} to ${firstName}`, a.partnerId);
      if (id === me.agentId) renameSession(firstName);
    }
    const by = id === me.agentId ? updated : manager;
    if (newRole) record(by, `made ${firstName} an ${role === "admin" ? "Admin" : "Agent"}`, null);
    if (newLeader) {
      setLeader(a.partnerId, id);
      record(by, `made ${id === me.agentId ? "themselves" : firstName} the ${company ? `team leader of ${company}` : "Team leader"}`, a.partnerId);
    }
    await refreshStaff();
    changed();
    return updated;
  },

  /** Only for people who haven't signed in yet. Prototype: nothing is really sent. */
  async resendInvite(id: ID): Promise<Agent> {
    const { all, by } = await asManager();
    const a = find(all, id);
    if (a.status !== "invited") throw new Error(`${a.firstName} has already signed in.`);
    record(by, `sent ${a.firstName}'s invite again`, a.partnerId);
    changed();
    return a;
  },

  /** They can't sign in and get no new requests. Returns where their open requests went. */
  async turnOff(id: ID): Promise<HandOver> {
    const { all, by } = await asManager();
    const a = find(all, id);
    if (a.status === "off") throw new Error("This account is already off.");
    if (a.status === "invited") throw new Error(`${a.firstName} hasn't signed in yet. Remove the account instead.`);
    checkCanLeave(all, a);
    const open = await openRequestsOf(id);
    await api.updateAgent(id, { status: "off" });
    freeLeader(a);
    const went = await handOver(open, a);
    record(by, `turned off ${a.firstName}'s account`, a.partnerId);
    changed();
    return went;
  },

  async turnOn(id: ID): Promise<Agent> {
    const { all, by } = await asManager();
    const a = find(all, id);
    if (a.status !== "off") throw new Error("This account is already on.");
    const updated = await api.updateAgent(id, { status: "active" });
    await refreshStaff();
    record(by, `turned on ${a.firstName}'s account`, a.partnerId);
    changed();
    return updated;
  },

  /** Gone for good. Their old messages keep their name. Returns where their open requests went. */
  async remove(id: ID): Promise<HandOver> {
    const { all, by } = await asManager();
    const a = find(all, id);
    checkCanLeave(all, a);
    const open = await openRequestsOf(id);
    markRemoved(id);
    freeLeader(a);
    const went = await handOver(open, a);
    record(by, `removed ${a.firstName}`, a.partnerId);
    changed();
    return went;
  },
};
