import type { AdminViewer } from "@shared/types";

/** Staff of the one team that uses the admin: Ecomdy. */
export type Viewer = Extract<AdminViewer, { side: "ecomdy" }>;

/**
 * Who is using the admin. Every admin api call takes this.
 *
 * It's one shared object: signing in (lib/session) changes it in place, so every screen that
 * imported it follows the signed-in person. Starts as Linh (fake data) until someone signs in.
 */
export const me: Viewer = { side: "ecomdy", agentId: "a-linh" };

/** Where the admin pages live. The Inbox is this address itself. */
export const BASE_PATH = "/admin/ecomdy";
export const INBOX_PATH = BASE_PATH;
export const OVERVIEW_PATH = `${BASE_PATH}/overview`;
/** The sign-in page. */
export const SIGN_IN_PATH = "/admin";
