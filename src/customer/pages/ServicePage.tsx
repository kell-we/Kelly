import { useEffect } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { api, NotFoundError } from "@shared/api";
import type { Article, HelpService } from "@shared/types";
import { Button } from "@shared/components";
import { useChat } from "../chat/ChatContext";
import { AskBox } from "../components/AskBox";
import { ArticleList } from "../components/ArticleList";
import { EmptyState, ErrorState, Skeleton } from "../components/States";
import { useLoad } from "../lib/useLoad";
import { useIsMobile } from "../lib/useMediaQuery";
import { NotFoundPage } from "./NotFoundPage";
import s from "./ServicePage.module.css";
import { BACK_TO_HOME } from "../layout/SiteLayout";
import { ASSISTANT_NAME, tabTitle } from "../brand";
import { BotAvatar } from "../components/BotAvatar";

/**
 * D2 Help by service: /help/services/:slug
 * Also serves /help/articles (all help articles) from the nav "Help articles" link,
 * with the same layout. TO CONFIRM: the "Help articles" page isn't drawn in the wireframes.
 */
export function ServicePage({ all = false }: { all?: boolean }) {
  const { slug = "" } = useParams();
  const chat = useChat();
  const mobile = useIsMobile();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const q = query.trim();
  // "See all updates" on Help home: every article, newest change first (all-articles page only).
  const byUpdate = all && params.get("sort") === "updated";

  const data = useLoad<{ service: HelpService | null; services: HelpService[]; articles: Article[] }>(async () => {
    const services = await api.listHelpServices();
    const service = all ? null : await api.getHelpService(slug);
    const articles = q
      ? await api.searchArticles(q, { serviceId: service?.id })
      : await api.listArticles({ serviceId: service?.id });
    if (byUpdate) articles.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return { service, services, articles };
  }, [slug, all, q, byUpdate], `service:${all ? "*" : slug}:${q}:${byUpdate ? "updated" : ""}`);

  const service = data.data?.service ?? null;
  const name = byUpdate ? "Recently updated" : all ? "All help articles" : service?.name ?? "";
  const ask = (question: string) => chat.open({ question, serviceName: service?.name });
  const askAbout = () => chat.open({ serviceName: service?.name });

  useEffect(() => { if (name) document.title = tabTitle(name); }, [name]);

  if (data.error instanceof NotFoundError) return <NotFoundPage what="help topic" />;

  return (
    <div className={s.page}>
      <div className={s.main}>
        <nav aria-label="Breadcrumb">
          <ol className={s.crumbs}>
            <li><Link to="/help" state={BACK_TO_HOME}>Help</Link></li>
            <li aria-current="page">{name || "…"}</li>
          </ol>
        </nav>

        <h1 className={s.h1}>{name || <span className="sr-only">Loading…</span>}</h1>
        {service && <p className={s.desc}>{service.description}</p>}
        {byUpdate && <p className={s.desc}>Every help article, newest change first.</p>}

        <AskBox
          label={all ? "Search help articles" : `Search in ${name}`}
          placeholder={all || mobile ? "Search articles…" : `Search in ${name}`}
          value={query}
          onChange={(v) => setParams({ ...(v ? { q: v } : {}), ...(byUpdate ? { sort: "updated" } : {}) }, { replace: true })}
          onAsk={ask}
          size="compact"
        />

        {q && data.data && (
          <p className={s.resultCount} aria-live="polite">
            {data.data.articles.length} {data.data.articles.length === 1 ? "result" : "results"} for “{q}”
          </p>
        )}

        {data.loading ? (
          <Skeleton lines={5} block={69} />
        ) : data.error ? (
          <ErrorState message="Couldn't load articles." onRetry={data.retry} />
        ) : data.data!.articles.length === 0 ? (
          q ? (
            <EmptyState action={<Button variant="secondary" onClick={() => ask(q)}>Ask in the chat</Button>}>
              No articles match “{q}”.
            </EmptyState>
          ) : (
            <EmptyState action={<Button variant="secondary" onClick={askAbout}>Ask in the chat</Button>}>
              No articles here yet. Ask us in the chat.
            </EmptyState>
          )
        ) : (
          <ArticleList
            articles={data.data!.articles}
            services={all ? data.data!.services : undefined}
            // The article's breadcrumb goes back here (search words included), not to the article's topic.
            from={{ label: name, path: location.pathname + location.search }}
          />
        )}
      </div>

      {/* Same "Ask HiDY" card as beside articles (user, 2026-12-17). */}
      <aside className={s.side} aria-labelledby="cant-find">
        <div className={s.askHead}>
          <BotAvatar size={40} />
          <div>
            <h2 id="cant-find" className={s.askTitle}>Can't find it?</h2>
            <p className={s.askSub}>{ASSISTANT_NAME} answers in seconds. If we need to check something, we reply in the same chat.</p>
          </div>
        </div>
        <button type="button" className={s.askButton} onClick={askAbout}>Ask {ASSISTANT_NAME}</button>
      </aside>
    </div>
  );
}
