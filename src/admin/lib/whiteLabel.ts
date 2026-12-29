/**
 * A partner's customer only knows the partner. Nothing that is sent to them may say "Ecomdy" or an Ecomdy staff name, also
 * when Ecomdy solves the request. lib/store checks every text that goes to a customer: replies, questions and appeal decisions.
 */
import type { Agent, Conversation } from "@shared/types";
import { isPartner } from "./me";

/** The staff name in the text, if any. "Hi Minh" is the customer's name, and names inside emails don't count. */
function staffNameIn(text: string, staff: Agent[]): string | undefined {
  return staff.filter((a) => a.team === "ecomdy").map((a) => a.firstName).find((name) => {
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<!(?:^|[^\\p{L}])(?:[Hh]i|[Hh]ello|[Hh]ey|[Dd]ear|[Cc]hào)\\s+(?:anh\\s+|chị\\s+|em\\s+)?)(?<![\\p{L}\\p{N}._%+@-])${safe}(?![\\p{L}\\p{N}_@-])`, "u").test(text);
  });
}

/** Why this text can't go to the customer, or null. A partner is never told an Ecomdy staff name, so theirs only checks "Ecomdy". */
export function whyNotSend(c: Conversation, text: string | undefined, staff: Agent[]): string | null {
  if (!c.partnerId || !text) return null;
  if (/ecomdy/i.test(text)) return "This customer doesn't know Ecomdy. Take out “Ecomdy”, then send.";
  const name = isPartner() ? undefined : staffNameIn(text, staff);
  return name ? `This is a partner's customer, so they can't see staff names. Take out “${name}”, then send.` : null;
}
