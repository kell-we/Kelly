import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { api } from "@shared/api";
import { Button, Chip } from "@shared/components";
import { useChat } from "../chat/ChatContext";
import { HOME_READY } from "../layout/SiteLayout";
import { AskBox } from "../components/AskBox";
import { SearchMatches } from "../components/SearchMatches";
import { EmptyState, ErrorState, Skeleton } from "../components/States";
import { ChevronRightIcon } from "../components/Icons";
import { TopicBento } from "../components/TopicBento";
import { NewToEcomdy, RecentlyUpdated } from "../components/HomeSections";
import { HowItWorks } from "../components/HowItWorks";
import { readMinutes } from "../lib/format";
import { useFlowBorder } from "../lib/useFlowBorder";
import { useLoad } from "../lib/useLoad";
import { useIsMobile } from "../lib/useMediaQuery";
import s from "./HelpHome.module.css";

/**
 * A soft colour wave, three cycles round the border: deep blue → electric → light blue → electric.
 * No near-white stop, so nothing reads as a bright "point"; the whole band of colour flows instead.
 */
const FLOW_WAVE_CYCLE = ["#2f2bc6", "#3d7bff", "#c4d5ff", "#3d7bff"];
const FLOW_WAVE = [...FLOW_WAVE_CYCLE, ...FLOW_WAVE_CYCLE, ...FLOW_WAVE_CYCLE];


/** D1 Help home, v4 (Figma page 07, D1 `959:1152`). Mobile (D4) stacks the same sections. */
export function HelpHome() {
  const chat = useChat();
  const mobile = useIsMobile();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const askPanel = useRef<HTMLDivElement>(null);
  const flowRing = useRef<HTMLSpanElement>(null);
  // Only the thin ring animates; the blurred glow stays static (redrawing a blur every frame made hovers lag).
  useFlowBorder(askPanel, [flowRing], FLOW_WAVE, 3800); // the wave moves one full lap in 3.8s

  const data = useLoad(
    () => Promise.all([api.listHelpServices(), api.listArticles(), api.listPopularArticles(), api.listPopularSearches()]),
    [],
  );
  const [services, articles, popular, popularSearches] = data.data ?? [];
  const topics = services?.filter((sv) => sv.group === "help") ?? [];
  const newCustomer = services?.find((sv) => sv.group === "new_customer");
  const newArticles = articles?.filter((a) => a.serviceId === newCustomer?.id) ?? [];

  // The search words live in the address (?q=), so Back keeps them.
  const setQuery = (q: string) => { setParams(q ? { q } : {}, { replace: true }); setMatchesOpen(true); };

  // Article matches float over the page as a dropdown, so the hero never changes height.
  // Closes on Escape or a click outside the search; opens again when the field is focused or typed in.
  const [matchesOpen, setMatchesOpen] = useState(true);
  // Opens upwards (over the headline). Falls back to opening downwards when the page is scrolled and there's
  // too little room between the sticky header (88px) and the panel.
  const [dropUp, setDropUp] = useState(true);
  useEffect(() => {
    if (!query || !matchesOpen) return;
    const update = () => {
      const top = askPanel.current?.getBoundingClientRect().top ?? 0;
      setDropUp(top - 88 > 280);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, [query, matchesOpen]);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!askPanel.current?.contains(e.target as Node)) setMatchesOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  const ask = (question: string) => chat.open({ question });

  // Nav links "Topics" / "Popular questions" go to /help#topics and /help#popular.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id && data.data) document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }, [location.hash, data.data]);

  useEffect(() => { document.title = "Help home · Support Center"; }, []);
  // Tell the layout the sections are on the page, so Back can return to the spot you left (SiteLayout).
  useEffect(() => {
    if (!data.loading) window.dispatchEvent(new Event(HOME_READY));
  }, [data.loading]);

  return (
    <>
      <section className={s.hero} aria-labelledby="hero-title">
        <div className={s.heroInner}>
          {/* TO CONFIRM: reply-time target (proposed: Payment 4 business hours, others 1 business day). */}
          <p className={s.status}>
            <span className={s.dot} aria-hidden="true" />
            Assistant online · the team replies in about 4 hours
          </p>
          <h1 id="hero-title" className={s.h1}>
            Hello, how can we <span className={s.h1Accent}>help today?</span>
          </h1>
          <p className={s.lead}>
            Ask in your own words. The assistant answers in seconds with the right steps, and hands you to a person
            when it can't.
          </p>

          <div
            ref={askPanel}
            className={s.askPanel}
            onFocus={() => setMatchesOpen(true)}
            onKeyDown={(e) => { if (e.key === "Escape") setMatchesOpen(false); }}
          >
            <span className={s.flowGlow} aria-hidden="true" />
            <span ref={flowRing} className={s.flowRing} aria-hidden="true" />
            <AskBox
              label="Ask a question or search help articles"
              placeholder={mobile ? "Ask or search…" : "e.g. \"my top-up hasn't arrived\""}
              value={query}
              onChange={setQuery}
              onAsk={ask}
              shortcut
            />
            {popularSearches && (
              <div className={s.popular}>
                <span className={s.popularLabel}>Popular</span>
                {popularSearches.slice(0, 3).map((p) => (
                  <Chip key={p} className={s.chip} onClick={() => setQuery(p)}>{p}</Chip>
                ))}
              </div>
            )}
            {/* Matches float just below the whole panel, so the panel and hero never change size. */}
            {query && matchesOpen && (
              <div className={[s.dropdown, dropUp && s.dropUp].filter(Boolean).join(" ")}>
                <SearchMatches query={query} onAsk={ask} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Each section sits on its own full-width band (white / grey / light indigo) with a category label,
          so the page reads as clearly separate parts. */}
      <div className={s.band}>
        <div className={s.bandInner}><HowItWorks /></div>
      </div>

      <div className={`${s.band} ${s.bandGrey}`}>
        <div className={s.bandInner}>
        {data.error && (
          <ErrorState message="Couldn't load help articles. You can still ask the assistant above." onRetry={data.retry} />
        )}

        <section aria-labelledby="topics" className={s.section}>
          <div className={s.sectionHead}>
            <div>
              <p className={s.eyebrow}>Topics</p>
              <h2 id="topics" className={s.h2}>Browse by topic</h2>
              <p className={s.sub}>Step-by-step help, written as the questions customers ask.</p>
            </div>
            {articles && articles.length > 0 && (
              <Link to="/help/articles" className={s.allLink}>
                All {articles.length} articles <ChevronRightIcon size={18} />
              </Link>
            )}
          </div>

          {data.loading ? (
            <Skeleton lines={4} block={mobile ? 120 : 208} columns={mobile ? 1 : 3} />
          ) : topics.length === 0 && !data.error ? (
            <EmptyState action={<Button variant="secondary" onClick={() => chat.open()}>Chat with us</Button>}>
              No help topics yet.
            </EmptyState>
          ) : (
            topics.length > 0 && <TopicBento topics={topics} articles={articles ?? []} popular={popular ?? []} onAsk={ask} />
          )}
        </section>
        </div>
      </div>

      <div className={s.band}>
        <div className={s.bandInner}>
        <section aria-labelledby="popular" className={s.section}>
          <div className={s.sectionHead}>
            <div>
              <p className={s.eyebrow}>Trending</p>
              <h2 id="popular" className={s.h2}>Popular questions</h2>
              <p className={s.sub}>Trending this week: what other customers asked in the last 7 days.</p>
            </div>
          </div>
          {data.loading ? (
            <Skeleton lines={3} block={72} columns={mobile ? 1 : 2} />
          ) : (
            popular && popular.length > 0 && (
              <ol className={s.questions} style={{ gridTemplateRows: mobile ? undefined : `repeat(${Math.ceil(popular.length / 2)}, auto)` }}>
                {popular.map((a, i) => {
                  const service = services?.find((sv) => sv.id === a.serviceId);
                  return (
                    <li key={a.id}>
                      <Link to={`/help/articles/${a.slug}`} className={s.question}>
                        <span className={s.qNum} aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                        <span className={s.qText}>
                          <span className={s.qTitle}>{a.title}</span>
                          <span className={s.qMeta}>
                            {service ? `${service.name} · ` : ""}{readMinutes(a.body)} min read
                          </span>
                        </span>
                        <ChevronRightIcon size={18} className={s.qChevron} />
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )
          )}
        </section>
        </div>
      </div>

      {articles && services && (
        <div className={`${s.band} ${s.bandGrey}`}>
          <div className={s.bandInner}><RecentlyUpdated articles={articles} services={services} /></div>
        </div>
      )}

      {newCustomer && newArticles.length > 0 && (
        <div className={`${s.band} ${s.bandIndigo}`}>
          <div className={s.bandInner}>
            <NewToEcomdy service={newCustomer} articles={newArticles} />
          </div>
        </div>
      )}

    </>
  );
}
