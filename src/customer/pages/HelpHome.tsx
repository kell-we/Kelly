import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { api } from "@shared/api";
import { Button } from "@shared/components";
import { useChat } from "../chat/ChatContext";
import { HOME_READY } from "../layout/SiteLayout";
import { AskBox } from "../components/AskBox";
import { SearchMatches } from "../components/SearchMatches";
import { EmptyState, ErrorState, Skeleton } from "../components/States";
import { ChevronRightIcon } from "../components/Icons";
import { TopicBento } from "../components/TopicBento";
import { NewToEcomdy, RecentlyUpdated } from "../components/HomeSections";
import { HowItWorks } from "../components/HowItWorks";
import { Reveal } from "../components/Reveal";
import { useIntro } from "../lib/intro";
import { readMinutes } from "../lib/format";
import { clamp01, useScrollProgress } from "../lib/scrollScene";
import { sweepBorder, useFlowBorder } from "../lib/useFlowBorder";
import { useLoad } from "../lib/useLoad";
import { useIsMobile } from "../lib/useMediaQuery";
import s from "./HelpHome.module.css";
import { tabTitle } from "../brand";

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
    () => Promise.all([api.listHelpServices(), api.listArticles(), api.listPopularArticles()]),
    [],
    "home",
  );
  const [services, articles, popular] = data.data ?? [];
  const topics = services?.filter((sv) => sv.group === "help") ?? [];
  const newCustomer = services?.find((sv) => sv.group === "new_customer");
  const newArticles = articles?.filter((a) => a.serviceId === newCustomer?.id) ?? [];

  // The search words live in the address (?q=), so Back keeps them.
  const setQuery = (q: string) => { setParams(q ? { q } : {}, { replace: true }); setMatchesOpen(true); };

  // Article matches float over the page as a dropdown, so the hero never changes height.
  // Closes on Escape or a click outside the search; opens again when the field is focused or typed in.
  const [matchesOpen, setMatchesOpen] = useState(true);
  // Opens below the panel, over the popular questions.
  const [dropUp, setDropUp] = useState(false);
  // Height the dropdown may use, so it never slides under the sticky header (or off the bottom of the window).
  const [dropRoom, setDropRoom] = useState(360);
  useEffect(() => {
    if (!query || !matchesOpen) return;
    const update = () => {
      const r = askPanel.current?.getBoundingClientRect();
      if (!r) return;
      // Always opens below the panel (user, 2026-12-08); it scrolls, so it only needs to fit the window.
      const below = window.innerHeight - r.bottom - 16;
      setDropUp(false);
      setDropRoom(Math.max(200, Math.min(420, below)));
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

  // Nav links "Topics" / "FAQ" / "New to Ecomdy" go to /help#topics, #popular and #new-here: scroll to that
  // section, just below the sticky header. Measured from the layout, not the screen: the scroll-in animation
  // (Reveal) shifts sections while they're off screen, and scrollIntoView would follow that shift and overshoot.
  // The #… is then taken out of the address, so refreshing the page opens it at the top, not at that section.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (!id || !data.data) return;
    let tries = 0, frame = 0;
    const go = () => {
      const target = document.getElementById(id);
      if (!target) { if (++tries < 120) frame = requestAnimationFrame(go); return; } // a section still loading
      const box = target.closest("section") ?? target;
      let top = 0;
      for (let el: HTMLElement | null = box as HTMLElement; el; el = el.offsetParent as HTMLElement | null) top += el.offsetTop;
      const header = document.querySelector("header")?.offsetHeight ?? 0;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      // FAQ (a short section) is centred in the space below the header; the others start just below it.
      const room = window.innerHeight - header;
      const h = (box as HTMLElement).offsetHeight;
      const y = id === "popular" && h + 64 < room ? top - header - (room - h) / 2 : top - header - 32;
      window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
      history.replaceState(history.state, "", location.pathname + location.search);
    };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [location.key, location.hash, location.pathname, location.search, data.data]);

  useEffect(() => { document.title = tabTitle("Support Center"); }, []);
  // Intro animation on the first visit only (see lib/intro): the hero's parts rise in one after another.
  const intro = useIntro(true);
  const flowGlow = useRef<HTMLSpanElement>(null);
  // Scrolling away from the top: the headline and intro line drift back and fade (--x, 0 → 1 over 520px).
  const hero = useRef<HTMLElement>(null);
  useScrollProgress(hero, () => clamp01(scrollY / 520), { varName: "--x", still: 0 });
  // Intro: as soon as the last FAQ row is in place, the Ask panel's border draws itself round, then glows brighter.
  // Waits for the FAQ to load so its rows are counted too.
  useEffect(() => {
    if (intro !== "play" || data.loading || !askPanel.current || !flowRing.current) return;
    let alive = true;
    let cancel = () => {};
    let timer = 0;
    requestAnimationFrame(() => {
      if (!alive) return;
      // The FAQ's rise-in animations (heading, then rows). The border starts a moment (400ms) after the FAQ
      // heading begins rising, so it draws while the rows come in.
      const faq = askPanel.current?.closest("section")?.querySelector('[aria-labelledby="popular"]');
      let wait = Infinity;
      for (const a of document.getAnimations()) {
        const target = (a.effect as KeyframeEffect | null)?.target;
        if (!target || !faq?.contains(target)) continue;
        const starts = Number(a.effect!.getComputedTiming().delay ?? 0);
        wait = Math.min(wait, starts - Number(a.currentTime ?? 0));
      }
      wait = Number.isFinite(wait) ? wait + 400 : 0;
      timer = window.setTimeout(() => {
        if (alive && askPanel.current && flowRing.current) {
          cancel = sweepBorder(askPanel.current, flowRing.current, flowGlow.current, 850);
        }
      }, Math.max(0, wait));
    });
    return () => { alive = false; clearTimeout(timer); cancel(); };
  }, [intro, data.loading]);
  // Tell the layout the sections are on the page, so Back can return to the spot you left (SiteLayout).
  useEffect(() => {
    if (!data.loading) window.dispatchEvent(new Event(HOME_READY));
  }, [data.loading]);

  return (
    <>
      <section ref={hero} className={[s.hero, intro === "wait" && s.introWait, intro === "play" && s.intro].filter(Boolean).join(" ")} aria-labelledby="hero-title">
        <div className={s.heroInner}>
          <h1 id="hero-title" className={s.h1}>
            Hello, how can we <span className={s.h1Accent}>help today?</span>
          </h1>
          <p className={s.lead}>
            The assistant answers in seconds with the right steps, and hands you to a person when it can't.
          </p>

          <div
            ref={askPanel}
            className={s.askPanel}
            onFocus={() => setMatchesOpen(true)}
            onKeyDown={(e) => { if (e.key === "Escape") setMatchesOpen(false); }}
          >
            <span ref={flowGlow} className={s.flowGlow} aria-hidden="true" />
            <span ref={flowRing} className={s.flowRing} aria-hidden="true" />
            <AskBox
              label="Ask a question or search help articles"
              placeholder="Ask in your own words…"
              value={query}
              onChange={setQuery}
              onAsk={ask}
              shortcut
              multiline
              beforeAsk={
                // TO CONFIRM: reply-time target (proposed: Payment 4 business hours, others 1 business day).
                <span className={`${s.status} ${s.statusInBox}`}>
                  <span className={s.dot} aria-hidden="true" />
                  Online · team replies in ~4 hours
                </span>
              }
            />
            {/* Matches float just below the whole panel, so the panel and hero never change size. */}
            {query && matchesOpen && (
              <div className={[s.dropdown, dropUp && s.dropUp].filter(Boolean).join(" ")} style={{ "--drop-room": `${dropRoom}px` } as CSSProperties}>
                <SearchMatches query={query} />
              </div>
            )}
          </div>


          {/* Popular questions live inside the hero, under the Ask panel, so the most common answers are in view
              as soon as the page opens. */}
          <section aria-labelledby="popular" className={s.heroPopular}>
            <div className={s.heroPopularHead}>
              <h2 id="popular" className={s.heroPopularTitle}>FAQ</h2>
              <span className={s.heroPopularSub}>Trending this week</span>
            </div>
          {data.loading ? (
            <Skeleton lines={3} block={52} columns={mobile ? 1 : 2} />
          ) : (
            popular && popular.length > 0 && (
              <ol className={s.heroQuestions} style={{ gridTemplateRows: mobile ? undefined : `repeat(${Math.ceil(popular.length / 2)}, 1fr)` }}>
                {popular.map((a, i) => {
                  const service = services?.find((sv) => sv.id === a.serviceId);
                  return (
                    <li key={a.id}>
                      <Link to={`/help/articles/${a.slug}`} className={s.heroQuestion} title={a.title}>
                        <span className={s.qNum} aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                        <span className={s.qText}>
                          <span className={s.qTitle}>{a.title}</span>
                          <span className={s.qMeta}>{service ? `${service.name} · ` : ""}{readMinutes(a.body)} min read</span>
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
          {data.error && (
            <ErrorState message="Couldn't load help articles. You can still ask the assistant above." onRetry={data.retry} />
          )}
        </div>
      </section>

      {/* Each section sits on its own full-width band (white / grey / light indigo) with a category label,
          so the page reads as clearly separate parts. */}
      <div className={`${s.band} ${s.bandGrey}`}>
        <Reveal className={s.bandInner}><HowItWorks /></Reveal>
      </div>

      <div className={s.band}>
        <Reveal className={s.bandInner} stagger>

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
        </Reveal>
      </div>

      {articles && services && (
        <div className={`${s.band} ${s.bandGrey}`}>
          <Reveal className={s.bandInner} stagger><RecentlyUpdated articles={articles} /></Reveal>
        </div>
      )}

      {newCustomer && newArticles.length > 0 && (
        <div className={s.band}>
          <Reveal className={s.bandInner} stagger>
            <NewToEcomdy service={newCustomer} articles={newArticles} />
          </Reveal>
        </div>
      )}

    </>
  );
}
