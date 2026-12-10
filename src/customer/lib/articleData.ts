import { api } from "@shared/api";
import type { Article, HelpService } from "@shared/types";
import { prefetch } from "./useLoad";

export const articleKey = (slug: string) => `article:${slug}`;
export const relatedKey = (slug: string) => `related:${slug}`;

/** The article, its topic and the list of topics (for the side column), fetched side by side (one round trip),
 *  so the page shows as soon as possible. */
export async function loadArticlePage(slug: string): Promise<{ article: Article; service: HelpService | undefined; services: HelpService[] }> {
  const [article, services] = await Promise.all([api.getArticle(slug), api.listHelpServices()]);
  return { article, service: services.find((sv) => sv.id === article.serviceId), services };
}

/** "Related" side list: loaded after the article, so it never holds the article back. */
export const loadRelated = (articleId: string) => api.listRelatedArticles(articleId);

/** Hovering or focusing any article link starts loading it, so the page opens without placeholders. */
export function prefetchArticleFromLink(target: EventTarget | null): void {
  const link = (target as Element | null)?.closest?.("a[href]");
  const m = link?.getAttribute("href")?.match(/^\/help\/articles\/([^/?#]+)/);
  if (!m) return;
  const slug = m[1];
  prefetch(articleKey(slug), () => loadArticlePage(slug));
  prefetch(relatedKey(slug), async () => loadRelated((await api.getArticle(slug)).id));
}
