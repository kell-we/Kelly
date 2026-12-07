import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@shared/api";
import type { Article } from "@shared/types";
import { Button } from "@shared/components";
import s from "./SearchMatches.module.css";

/**
 * Article matches under the D1 ask box, as you type.
 * No matches → "No articles match …" + Ask the assistant with the same words (never a dead end).
 */
export function SearchMatches({ query, onAsk }: { query: string; onAsk: (q: string) => void }) {
  const [results, setResults] = useState<Article[] | null>(null);
  const [failed, setFailed] = useState(false);
  const q = query.trim();

  useEffect(() => {
    if (!q) { setResults(null); return; }
    let alive = true;
    // Wait for a short pause in typing before searching.
    const t = setTimeout(() => {
      api.searchArticles(q)
        .then((r) => { if (alive) { setResults(r); setFailed(false); } })
        .catch(() => alive && setFailed(true));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);

  if (!q) return null;
  return (
    <div className={s.panel}>
      <p className="sr-only" aria-live="polite">
        {results ? `${results.length} ${results.length === 1 ? "article matches" : "articles match"}` : ""}
      </p>
      {failed ? (
        <p className={s.note}>⚠ Couldn't search articles. You can still ask the assistant.</p>
      ) : results === null ? (
        <p className={s.note}>Searching…</p>
      ) : results.length === 0 ? (
        <div className={s.none}>
          <p className={s.note}>No articles match “{q}”.</p>
          <Button variant="secondary" onClick={() => onAsk(q)}>Ask the assistant</Button>
        </div>
      ) : (
        <ul className={s.list}>
          {results.slice(0, 5).map((a) => (
            <li key={a.id}>
              <Link to={`/help/articles/${a.slug}`} className={s.match}>
                <span className={s.title}>{a.title}</span>
                <span className={s.summary}>{a.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
