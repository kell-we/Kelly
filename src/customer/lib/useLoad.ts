import { useCallback, useEffect, useRef, useState } from "react";

export interface Loaded<T> {
  data: T | undefined;
  error: Error | undefined;
  loading: boolean;
  retry: () => void;
}

/**
 * Results already loaded in this visit, by cache key. A page you come back to (Back, breadcrumb, link)
 * shows its last data straight away instead of loading placeholders, so it doesn't flash or jump while
 * the scroll position is put back. Fresh data is still fetched quietly and swapped in.
 * Not kept across a full reload.
 */
const cache = new Map<string, unknown>();
/** Loads already on their way, by cache key (from a hover prefetch), so a click reuses them. */
const inflight = new Map<string, Promise<unknown>>();

function run<T>(key: string | undefined, load: () => Promise<T>): Promise<T> {
  if (key === undefined) return load();
  const pending = inflight.get(key) as Promise<T> | undefined;
  if (pending) return pending;
  const p = load()
    .then((data) => { cache.set(key, data); return data; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** Start loading a page's data early (e.g. when a link is hovered), so it opens without placeholders. */
export function prefetch<T>(key: string, load: () => Promise<T>): void {
  if (cache.has(key) || inflight.has(key)) return;
  run(key, load).catch(() => {}); // the page shows its own error if it still fails when opened
}

/**
 * Loads data from the fake API and tracks loading / error, with a Retry.
 * Pass `cacheKey` (unique per page + params) to show the last result instantly on a revisit.
 */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[], cacheKey?: string): Loaded<T> {
  const [attempt, setAttempt] = useState(0);
  const cached = (key?: string) => (key !== undefined && cache.has(key) ? (cache.get(key) as T) : undefined);
  const [state, setState] = useState<{ data?: T; error?: Error; loading: boolean; key?: string }>(() => {
    const data = cached(cacheKey);
    return data !== undefined ? { data, loading: false, key: cacheKey } : { loading: true, key: cacheKey };
  });

  // Params changed (e.g. another article): show its cached result, or placeholders, in the same render,
  // so the old page's data never shows under the new address.
  let view = state;
  if (state.key !== cacheKey) {
    const data = cached(cacheKey);
    view = data !== undefined ? { data, loading: false, key: cacheKey } : { loading: true, key: cacheKey };
  }

  const keyRef = useRef(cacheKey);
  keyRef.current = cacheKey;

  useEffect(() => {
    let alive = true;
    const key = keyRef.current;
    const hit = cached(key);
    // Revisit: keep showing the cached result while refreshing; otherwise show placeholders.
    setState(hit !== undefined ? { data: hit, loading: false, key } : { loading: true, key });
    run(key, load)
      .then((data) => { if (alive) setState({ data, loading: false, key }); })
      .catch((error: Error) => {
        // A failed refresh keeps the result already on screen.
        if (alive) setState(hit !== undefined ? { data: hit, loading: false, key } : { error, loading: false, key });
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { data: view.data, error: view.error, loading: view.loading, retry };
}
