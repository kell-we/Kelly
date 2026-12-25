import { useEffect, useState, type MouseEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { NotFoundError } from "@shared/api";
import type { Article, HelpService } from "@shared/types";
import { useChat } from "../chat/ChatContext";
import { Skeleton, ErrorState } from "../components/States";
import { ArrowRightIcon, SparklesIcon, TopicIcon } from "../components/Icons";
import { BotAvatar } from "../components/BotAvatar";
import { formatDate, readMinutes } from "../lib/format";
import { headingId, Markdown } from "../lib/Markdown";
import { useLoad } from "../lib/useLoad";
import { articleKey, loadArticlePage, loadRelated, relatedKey } from "../lib/articleData";
import { NotFoundPage } from "./NotFoundPage";
import type { ArticleFrom } from "../components/ArticleList";
import s from "./ArticlePage.module.css";
import { BACK_TO_HOME } from "../layout/SiteLayout";
import { ASSISTANT_NAME, tabTitle } from "../brand";

/** D3 Article (desktop) / D5 (mobile): /help/articles/:slug
 *  Reading column on the left (user, 2026-12-10: everything left-aligned): breadcrumb → title → meta → short
 *  answer → steps → Related → Still stuck?
 *  Wide screens add a side column on the right (user, 2026-12-10: the right side was too empty), which stays in
 *  view while reading: "On this page" (the article's sections, the one you're reading highlighted), "Ask HiDY"
 *  (replaces "Still stuck?" there) and the help topics. Narrower screens: one column, as before. */
export function ArticlePage() {
  const { slug = "" } = useParams();
  const data = useLoad(() => loadArticlePage(slug), [slug], articleKey(slug));
  const articleId = data.data?.article.id;
  const related = useLoad(
    () => (articleId ? loadRelated(articleId) : Promise.resolve([])),
    [articleId],
    articleId ? relatedKey(slug) : undefined,
  );

  useEffect(() => { if (data.data) document.title = tabTitle(data.data.article.title); }, [data.data]);

  if (data.error instanceof NotFoundError) return <NotFoundPage what="article" />;

  if (data.loading || data.error || !data.data) {
    return (
      <div className={s.page}><div className={s.main}>
        {data.loading ? (
          <div className={s.loading}>
            <h1 className="sr-only">Loading article</h1>
            <Skeleton lines={1} height={14} />
            <Skeleton lines={1} height={40} />
            <Skeleton lines={1} height={14} />
            <Skeleton lines={6} />
          </div>
        ) : (
          <ErrorState message="Couldn't load this article." onRetry={data.retry} />
        )}
      </div></div>
    );
  }

  const { article, service, services } = data.data;
  return (
    <div className={s.page}>
    <article className={s.main}>
      <Head article={article} service={service} />

      {/* Answer first: the summary is the one-line answer. */}
      <section id="short-answer" className={s.short} aria-label="Short answer">
        <p className={s.shortLabel}><SparklesIcon size={14} /> Short answer</p>
        <p className={s.shortText}>{article.summary}</p>
      </section>

      <div className={s.prose}>
        <Markdown text={article.body} />
      </div>


      {related.data && related.data.length > 0 && (
        <nav className={s.related} aria-labelledby="related">
          <h2 id="related" className={s.relatedTitle}>Related articles</h2>
          <ul className={s.relatedList}>
            {related.data.map((r) => (
              <li key={r.id}>
                <Link to={`/help/articles/${r.slug}`} className={s.relatedLink}>
                  <span className={s.relatedName}>{r.title}</span>
                  <span className={s.relatedSummary}>{r.summary}</span>
                  <span className={s.relatedMore}>Read <ArrowRightIcon size={14} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <StillStuck title={article.title} slug={article.slug} />
    </article>

    <SideColumn article={article} service={service} services={services} />
    </div>
  );
}

/** The article's sections, from its "## " headings (same ids as Markdown gives them), after the short answer. */
function sectionsOf(article: Article) {
  const heads = article.body.split(/\n/).filter((l) => l.startsWith("## ")).map((l) => l.slice(3).trim());
  return [
    { id: "short-answer", label: "Short answer" },
    ...heads.map((h) => ({ id: headingId(h), label: h.replace(/\*\*|`/g, "") })),
  ];
}

/** Articles that also offer the appeal form. */
const APPEAL_ARTICLES = new Set(["how-to-appeal-a-block", "why-was-my-ad-account-blocked"]);

/** Wide screens: the right-hand column (stays in view while reading). */
function SideColumn({ article, service, services }: { article: Article; service: HelpService | undefined; services: HelpService[] }) {
  const chat = useChat();
  const sections = sectionsOf(article);
  const [current, setCurrent] = useState(sections[0]?.id);

  // Highlight the section being read: the last one whose heading has come up past the reading line (a bit above
  // the middle of the screen). A heading near the top only, as before, never got there on short articles, so
  // the last sections could never be highlighted.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = Math.max(160, innerHeight * 0.45);
      let id = sections[0]?.id;
      for (const sec of sections) {
        const el = document.getElementById(sec.id);
        if (el && el.getBoundingClientRect().top <= line) id = sec.id;
      }
      // At the very bottom the last section counts as read, even if its heading can't reach the line.
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) id = sections[sections.length - 1]?.id;
      setCurrent(id);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); };
  }, [article.id]); // eslint-disable-line react-hooks/exhaustive-deps -- sections come from the article

  // Smooth scroll to the section, below the sticky header, without putting #… in the address (a refresh then
  // opens the article at the top, like the home page's nav links).
  const go = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    const header = document.querySelector("header")?.offsetHeight ?? 0;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - header - 24), behavior: reduce ? "auto" : "smooth" });
    el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true }); // keyboard and screen-reader users land there too
  };

  return (
    <aside className={s.side} aria-label="More on this article">
      <nav aria-labelledby="toc-title">
        <p id="toc-title" className={s.sideLabel}>On this page</p>
        <ol className={s.tocList}>
          {sections.map((sec) => (
            <li key={sec.id}>
              <a href={`#${sec.id}`} onClick={(e) => go(e, sec.id)} className={s.tocLink} aria-current={sec.id === current ? "location" : undefined}>
                {sec.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <section className={s.askCard} aria-labelledby="ask-side">
        <div className={s.askHead}>
          <BotAvatar size={40} />
          <div>
            <h2 id="ask-side" className={s.askTitle}>Still stuck?</h2>
            <p className={s.askSub}>{ASSISTANT_NAME} knows this article and answers in seconds.</p>
          </div>
        </div>
        <button type="button" className={s.askButton} onClick={() => chat.open({ readArticleTitle: article.title })}>
          Ask {ASSISTANT_NAME}
        </button>
        {APPEAL_ARTICLES.has(article.slug) && (
          <button type="button" className={s.askButton} onClick={() => chat.open({ appeal: true })}>Appeal a block</button>
        )}
      </section>

      {services.length > 0 && (
        <nav aria-labelledby="topics-side">
          <p id="topics-side" className={s.sideLabel}>Help topics</p>
          <ul className={s.topicList}>
            {services.map((sv) => (
              <li key={sv.id}>
                <Link to={`/help/services/${sv.slug}`} className={s.topicLink} aria-current={sv.id === service?.id ? "true" : undefined}>
                  <span className={s.topicIcon} aria-hidden="true"><TopicIcon slug={sv.slug} size={16} /></span>
                  {sv.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </aside>
  );
}

function Head({ article, service }: { article: Article; service: HelpService | undefined }) {
  // Opened from a list (all articles, a topic, search results): go back to that list.
  // Otherwise (link, popular question, related article): the article's own topic.
  const from = (useLocation().state as { from?: ArticleFrom } | null)?.from;
  const parent: ArticleFrom | null = from
    ?? (service ? { label: service.name, path: `/help/services/${service.slug}` } : null);
  return (
    <header className={s.head}>
      {/* Desktop: full breadcrumb. Phones: one back link (D5). */}
      <nav aria-label="Breadcrumb">
        <ol className={s.crumbs}>
          <li><Link to="/help" state={BACK_TO_HOME}>Help</Link></li>
          {parent && <li><Link to={parent.path}>{parent.label}</Link></li>}
          <li aria-current="page">{article.title}</li>
        </ol>
        <Link to={parent?.path ?? "/help"} state={parent ? undefined : BACK_TO_HOME} className={s.back}>‹ {parent?.label ?? "Help"}</Link>
      </nav>

      <h1 className={s.h1}>{article.title}</h1>
      <p className={s.meta}>
        <span>Updated <time dateTime={article.updatedAt}>{formatDate(article.updatedAt)}</time></span>
        <span>{readMinutes(article.body)} min read</span>
      </p>
    </header>
  );
}

/** Ask in the chat, with this article attached. */
function StillStuck({ title, slug }: { title: string; slug: string }) {
  const chat = useChat();
  return (
    <section className={s.stuck} aria-labelledby="stuck">
      <BotAvatar size={52} />
      <div className={s.stuckText}>
        <h2 id="stuck" className={s.stuckTitle}>Still stuck?</h2>
        <p className={s.stuckSub}>Ask us in the chat. We already know which article you read.</p>
      </div>
      <button type="button" className={s.stuckButton} onClick={() => chat.open({ readArticleTitle: title })}>
        Ask {ASSISTANT_NAME}
      </button>
      {APPEAL_ARTICLES.has(slug) && (
        <button type="button" className={s.stuckButton} onClick={() => chat.open({ appeal: true })}>Appeal a block</button>
      )}
    </section>
  );
}

