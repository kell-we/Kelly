import { Link } from "react-router-dom";
import type { Article, HelpService } from "@shared/types";
import { readMinutes } from "../lib/format";
import s from "./ArticleList.module.css";

/** Where the visitor opened an article from, so its breadcrumb / back link can return there. */
export interface ArticleFrom { label: string; path: string }

/** List of article rows: question title, "Service · N min read", › (D1 Popular, D2 list). */
export function ArticleList({ articles, services, from }: { articles: Article[]; services?: HelpService[]; from?: ArticleFrom }) {
  return (
    <ul className={s.list}>
      {articles.map((a) => {
        const service = services?.find((sv) => sv.id === a.serviceId);
        return (
          <li key={a.id}>
            <Link to={`/help/articles/${a.slug}`} state={from ? { from } : undefined} className={s.row}>
              <span className={s.text}>
                <span className={s.title}>{a.title}</span>
                <span className={s.meta}>
                  {service ? `${service.name} · ` : ""}{readMinutes(a.body)} min read
                </span>
              </span>
              <span className={s.chevron} aria-hidden="true">›</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
