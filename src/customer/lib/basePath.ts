/** Where the site lives. Locally it is the root ("/"); on GitHub Pages it is "/Kelly/" (set by BASE_PATH when
 *  building, see vite.config.ts). Router links already include it; these helpers cover raw browser addresses and
 *  files in public/. */
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, ""); // "" locally, "/Kelly" on GitHub Pages

/** The browser's address without the site folder, e.g. "/Kelly/help" → "/help". */
export const appPath = (path = window.location.pathname) =>
  BASE && path.startsWith(BASE) ? path.slice(BASE.length) || "/" : path;

/** A file in public/, e.g. asset("/video/a.mp4") → "/Kelly/video/a.mp4" on GitHub Pages. */
export const asset = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, "");
