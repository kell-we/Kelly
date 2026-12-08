import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api, NotFoundError } from "@shared/api";
import type { Article, HelpService } from "@shared/types";
import { ArticleCard } from "@shared/components";
import { useChat } from "../chat/ChatContext";
import { Skeleton, ErrorState } from "../components/States";
import { CheckCircleIcon, ThumbsDownIcon, ThumbsUpIcon } from "../components/Icons";
import { formatDate, readMinutes } from "../lib/format";
import { Markdown } from "../lib/Markdown";
import { useLoad } from "../lib/useLoad";
import { NotFoundPage } from "./NotFoundPage";
import type { ArticleFrom } from "../components/ArticleList";
import s from "./ArticlePage.module.css";

/** D3 Article (desktop) / D5 (mobile): /help/articles/:slug */
export function ArticlePage() {
  const { slug = "" } = useParams();
  const data = useLoad<{ article: Article; service: HelpService | undefined; related: Article[] }>(async () => {
    const article = await api.getArticle(slug);
    const [services, related] = await Promise.all([api.listHelpServices(), api.listRelatedArticles(article.id)]);
    return { article, service: services.find((sv) => sv.id === article.serviceId), related };
  }, [slug]);

  useEffect(() => { if (data.data) document.title = `${data.data.article.title} · Support Center`; }, [data.data]);

  if (data.error instanceof NotFoundError) return <NotFoundPage what="article" />;

  return (
    <div className={s.page}>
      <article className={s.article}>
        {data.loading ? (
          <>
            <h1 className="sr-only">Loading article</h1>
            <Skeleton lines={1} height={28} />
            <Skeleton lines={8} />
          </>
        ) : data.error ? (
          <ErrorState message="Couldn't load this article." onRetry={data.retry} />
        ) : (
          <Body {...data.data!} />
        )}
      </article>

      {data.data && data.data.related.length > 0 && (
        <aside className={s.related} aria-labelledby="related">
          <h2 id="related" className={s.relatedTitle}>Related</h2>
          {data.data.related.map((r) => (
            <ArticleCard key={r.id} title={r.title} summary={r.summary} href={`/help/articles/${r.slug}`} />
          ))}
        </aside>
      )}
    </div>
  );
}

function Body({ article, service }: { article: Article; service: HelpService | undefined }) {
  // Opened from a list (all articles, a topic, search results): go back to that list.
  // Otherwise (link, popular question, related article): the article's own topic.
  const from = (useLocation().state as { from?: ArticleFrom } | null)?.from;
  const parent: ArticleFrom | null = from
    ?? (service ? { label: service.name, path: `/help/services/${service.slug}` } : null);
  return (
    <>
      {/* Desktop: full breadcrumb. Phones: one back link (D5). */}
      <nav aria-label="Breadcrumb" className={s.crumbsWrap}>
        <ol className={s.crumbs}>
          <li><Link to="/help">Help</Link></li>
          {parent && <li><Link to={parent.path}>{parent.label}</Link></li>}
          <li aria-current="page">{article.title}</li>
        </ol>
        <Link to={parent?.path ?? "/help"} className={s.back}>‹ {parent?.label ?? "Help"}</Link>
      </nav>

      <h1 className={s.h1}>{article.title}</h1>
      <p className={s.meta}>
        Updated <time dateTime={article.updatedAt}>{formatDate(article.updatedAt)}</time> · {readMinutes(article.body)} min read
      </p>
      {/* Answer first: the summary is the one-line answer. */}
      <p className={s.answer}>{article.summary}</p>
      <div className={s.prose}>
        <Markdown text={article.body} />
      </div>

      <Feedback article={article} />
    </>
  );
}

/** "Did this answer your question?" Yes → thanks + counted. No → chat with the article attached. */
function Feedback({ article }: { article: Article }) {
  const chat = useChat();
  const [state, setState] = useState<"ask" | "sending" | "thanks" | "error">("ask");

  // Reset when moving to another article.
  useEffect(() => setState("ask"), [article.id]);

  async function yes() {
    setState("sending");
    try {
      await api.sendArticleFeedback(article.id, true);
      setState("thanks");
    } catch {
      setState("error");
    }
  }
  function no() {
    // Counting a "No" shouldn't block the customer getting help, so don't wait for it.
    api.sendArticleFeedback(article.id, false).catch(() => {});
    chat.open({ readArticleTitle: article.title });
  }

  return (
    <section className={s.feedback} aria-labelledby="feedback-title">
      <div aria-live="polite" className={s.feedbackInner}>
        {state === "thanks" ? (
          <p className={s.thanks}>
            <span className={s.thanksIcon} aria-hidden="true"><CheckCircleIcon size={20} /></span>
            <span><strong id="feedback-title">Thanks for letting us know.</strong> It helps us keep these articles useful.</span>
          </p>
        ) : (
          <>
            <div className={s.feedbackText}>
              <h2 id="feedback-title" className={s.feedbackTitle}>Did this answer your question?</h2>
              <p className={s.feedbackSub}>If not, the assistant can pick up from here.</p>
              {state === "error" && <p className={s.feedbackError} role="alert">⚠ Couldn't send that. Try Yes again.</p>}
            </div>
            <div className={s.buttons}>
              <button type="button" className={s.vote} onClick={yes} disabled={state === "sending"}>
                <ThumbsUpIcon size={18} /> {state === "sending" ? "Sending…" : "Yes"}
              </button>
              <button type="button" className={s.vote} onClick={no}>
                <ThumbsDownIcon size={18} /> No, ask the assistant
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
