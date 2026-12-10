/**
 * Collapsed or expanded sidebar, remembered for next time (this browser). Default: expanded.
 * Storage can fail (private mode, blocked storage): then the choice lasts this visit only, never breaks the page.
 */
const KEY = "admin-sidebar-collapsed";

export function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(KEY, collapsed ? "1" : "0");
  } catch { /* the choice just isn't remembered */ }
}
