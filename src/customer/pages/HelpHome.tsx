import { useEffect, useState } from "react";
import { api } from "@shared/api";
import type { Article } from "@shared/types";

// D1 Help home: placeholder that proves the shared types + fake API work.
export function HelpHome() {
  const [articles, setArticles] = useState<Article[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listArticles().then(setArticles).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "var(--space-8) var(--space-4)" }}>
      <h1>How can we help?</h1>
      {error && <p role="alert">⚠ {error}</p>}
      {!articles && !error && <p aria-live="polite">Loading…</p>}
      {articles?.length === 0 && <p>No articles yet.</p>}
      <ul>
        {articles?.map((a) => (
          <li key={a.id}>
            <a href={`/help/articles/${a.slug}`}>{a.title}</a>: {a.summary}
          </li>
        ))}
      </ul>
    </main>
  );
}
