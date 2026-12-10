import type { ReactNode } from "react";
import { ArticleFigure } from "../components/ArticleFigures";

/**
 * Tiny, safe markdown renderer for help articles: ## headings, - and 1. lists, **bold**, paragraphs, and
 * pictures on their own line: ![alt text](address "caption"). Address "figure:<name>" = one of our drawn
 * illustrations (components/ArticleFigures); any other address = an ordinary image.
 * Builds React elements (no innerHTML). Swap for a library if articles need more.
 */
export function Markdown({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <>
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const img = /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/.exec(block.trim());
        if (img) {
          const [, alt, src, caption] = img;
          if (src.startsWith("figure:")) return <ArticleFigure key={i} name={src.slice(7)} alt={alt} caption={caption} />;
          return (
            <figure key={i}>
              <img src={src} alt={alt} loading="lazy" style={{ maxWidth: "100%", height: "auto", borderRadius: 12 }} />
              {caption && <figcaption>{caption}</figcaption>}
            </figure>
          );
        }
        if (block.startsWith("## ")) return <h2 key={i} id={headingId(block.slice(3))}>{inline(block.slice(3))}</h2>;
        if (lines.every((l) => /^- /.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}</ul>;
        if (lines.every((l) => /^\d+\. /.test(l))) return <ol key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\d+\. /, ""))}</li>)}</ol>;
        return <p key={i}>{inline(block)}</p>;
      })}
    </>
  );
}

/** Anchor id for a "## " heading, e.g. "While you wait" → "while-you-wait" (so a section can be linked to). */
export function headingId(text: string): string {
  return text.toLowerCase().replace(/\*\*/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}
