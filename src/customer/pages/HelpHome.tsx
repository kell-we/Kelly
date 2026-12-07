import { useEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { api } from "@shared/api";
import { Button, Chip } from "@shared/components";
import { useChat } from "../chat/ChatContext";
import { AskBox } from "../components/AskBox";
import { ArticleList } from "../components/ArticleList";
import { SearchMatches } from "../components/SearchMatches";
import { EmptyState, ErrorState, Skeleton } from "../components/States";
import { useLoad } from "../lib/useLoad";
import { useIsMobile } from "../lib/useMediaQuery";
import s from "./HelpHome.module.css";

/** D1 Help home (desktop) / D4 (mobile). */
export function HelpHome() {
  const chat = useChat();
  const mobile = useIsMobile();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";

  const data = useLoad(
    () => Promise.all([api.listHelpServices(), api.listArticles(), api.listPopularArticles(), api.listPopularSearches()]),
    [],
  );
  const [services, articles, popular, popularSearches] = data.data ?? [];
  const helpServices = services?.filter((sv) => sv.group === "help") ?? [];
  const newCustomer = services?.find((sv) => sv.group === "new_customer");
  const newArticles = articles?.filter((a) => a.serviceId === newCustomer?.id) ?? [];

  // The search words live in the address (?q=), so Back keeps them.
  const setQuery = (q: string) => setParams(q ? { q } : {}, { replace: true });
  const ask = (question: string) => chat.open({ question });

  // "Services" in the nav links to /help#services.
  useEffect(() => {
    if (location.hash === "#services" && data.data) document.getElementById("services")?.scrollIntoView();
  }, [location.hash, data.data]);

  useEffect(() => { document.title = "Help home · Support Center"; }, []);

  return (
    <>
      <section className={s.hero}>
        <h1 className={s.h1}>How can we help?</h1>
        <p className={s.lead}>Ask the assistant or search help articles.</p>
        <div className={s.askWrap}>
          <AskBox
            label="Ask a question or search help articles"
            placeholder={mobile ? "Ask or search…" : "e.g. “My top-up hasn't arrived” or “How much does it cost?”"}
            value={query}
            onChange={setQuery}
            onAsk={ask}
          />
          <SearchMatches query={query} onAsk={ask} />
        </div>
        {popularSearches && !query && (
          <div className={s.popular}>
            <span className={s.popularLabel}>Popular:</span>
            {popularSearches.map((p) => (
              <Chip key={p} onClick={() => setQuery(p)}>{p}</Chip>
            ))}
          </div>
        )}
      </section>

      <div className={s.body}>
        {data.error && (
          <ErrorState message="Couldn't load help articles. You can still ask the assistant above." onRetry={data.retry} />
        )}

        <section aria-labelledby="services" className={s.section}>
          <h2 id="services" className={s.h2}>Help by service</h2>
          {data.loading ? (
            <Skeleton lines={4} block={mobile ? 66 : 182} columns={mobile ? 1 : 4} />
          ) : helpServices.length === 0 && !data.error ? (
            <EmptyState action={<Button variant="secondary" onClick={() => chat.open()}>Chat with us</Button>}>
              No help topics yet.
            </EmptyState>
          ) : (
            <ul className={s.grid}>
              {helpServices.map((sv) => {
                const count = articles?.filter((a) => a.serviceId === sv.id).length ?? 0;
                return (
                  <li key={sv.id}>
                    <Link to={`/help/services/${sv.slug}`} className={s.service}>
                      <span className={s.icon} aria-hidden="true" />
                      <span className={s.serviceText}>
                        <span className={s.serviceName}>{sv.name}</span>
                        <span className={s.serviceDesc}>{sv.description}</span>
                        <span className={s.count}>{count} {count === 1 ? "article" : "articles"}</span>
                      </span>
                      <span className={s.chevron} aria-hidden="true">›</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {newCustomer && newArticles.length > 0 && (
          <section aria-labelledby="new-here" className={s.newHere}>
            <div>
              <h2 id="new-here" className={s.h2}>New to Ecomdy?</h2>
              <p className={s.muted}>What we do, which service to start with, and how pricing works.</p>
            </div>
            <div className={s.newButtons}>
              {newArticles.map((a) => (
                <Button key={a.id} variant="secondary" href={`/help/articles/${a.slug}`}>{a.title}</Button>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="popular-articles" className={s.section}>
          <h2 id="popular-articles" className={s.h2}>Popular articles</h2>
          {data.loading ? <Skeleton lines={3} block={69} /> : popular && <ArticleList articles={popular} services={services} />}
        </section>
      </div>

      <section className={s.stillNeed} aria-labelledby="still-need">
        <h2 id="still-need" className={s.stillTitle}>Still need help?</h2>
        <Button variant="secondary" onClick={() => chat.open()}>Chat with us</Button>
      </section>
    </>
  );
}
