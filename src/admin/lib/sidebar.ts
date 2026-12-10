/**
 * Collapsed or expanded sidebar.
 * - Below 1100px wide it starts collapsed (icons only), so the tables get the room. It can still be opened.
 * - From 1100px up, the person's own choice is used (remembered in this browser). Default: expanded.
 * Storage can fail (private mode, blocked storage): then the choice lasts this visit only, never breaks the page.
 */
const KEY = "admin-sidebar-collapsed";
export const SMALL_SCREEN = "(max-width: 1099px)";

export const isSmallScreen = () =>
  typeof window !== "undefined" && !!window.matchMedia?.(SMALL_SCREEN).matches;

/** The saved choice: true / false, or null when the person never chose. */
function savedChoice(): boolean | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "1" ? true : v === "0" ? false : null;
  } catch {
    return null;
  }
}

/** Collapsed or not at this screen width: small screens collapse, wider ones follow the saved choice. */
export function readSidebarCollapsed(): boolean {
  return isSmallScreen() ? true : savedChoice() ?? false;
}

export function saveSidebarCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(KEY, collapsed ? "1" : "0");
  } catch { /* the choice just isn't remembered */ }
}
