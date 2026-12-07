import { Link } from "react-router-dom";
import s from "./ArticleCard.module.css";

export interface ArticleCardProps {
  title: string;
  summary: string;
  /** The whole card is one real link (can be opened in a new tab, shared). */
  href: string;
  /** Heading level for the title, so headings stay in order on each page. Default 3. */
  headingLevel?: 2 | 3 | 4;
}

/** WF/Article card. Used on Help home, Help by service and in bot answers. */
export function ArticleCard({ title, summary, href, headingLevel = 3 }: ArticleCardProps) {
  const H = `h${headingLevel}` as const;
  return (
    <Link className={s.card} to={href}>
      <H className={s.title}>{title}</H>
      <p className={s.summary}>{summary}</p>
    </Link>
  );
}
