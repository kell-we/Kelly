import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "@shared/api";
import { useChat } from "../chat/ChatContext";
import { HOME_READY } from "../layout/SiteLayout";
import { ErrorState, Skeleton } from "../components/States";
import { ChevronRightIcon } from "../components/Icons";
import { NewToEcomdy } from "../components/HomeSections";
import { HeroChat } from "../components/HeroChat";
import { VideoSection, WhyEcomdy } from "../components/Promo";
import { Reveal } from "../components/Reveal";
import { useIntro } from "../lib/intro";
import { readMinutes } from "../lib/format";
import { useLoad } from "../lib/useLoad";
import { useIsMobile } from "../lib/useMediaQuery";
import s from "./HelpHome.module.css";
import { tabTitle } from "../brand";
import { BASE } from "../lib/basePath";

/**
 * D1 Help home, v2 (supervisor feedback, 2026-12-11). v1 (Ask panel + FAQ hero, How it works, What's new) is
 * saved as git tag `v1`.
 *  1. Hero = the chat itself, like Claude (HeroChat): one input, history saved on this device, no sign-in.
 *     Under its box: the FAQ (most-read questions) with topic filter chips (1A, 2026-12-16: replaces the
 *     "Browse by topic" section and the nav Topics dropdown, which the supervisor found dated) (trust line removed 2026-12-16).
 *  2. Video (replaces the How it works text steps).
 *  3. Why Ecomdy: stats, testimonials, awards (replaces What's new).  4. New to Ecomdy.
 */
export function HelpHome() {
  const chat = useChat();
  const mobile = useIsMobile();
  const location = useLocation();

  const data = useLoad(
    () => Promise.all([api.listHelpServices(), api.listArticles(), api.listPopularArticles()]),
    [],
    "home",
  );
  const [services, articles, popular] = data.data ?? [];
  const newCustomer = services?.find((sv) => sv.group === "new_customer");
  const newArticles = articles?.filter((a) => a.serviceId === newCustomer?.id) ?? [];
  // FAQ = the 6 most-read questions (topic chips removed, user 2026-12-16).
  const faq = (popular ?? []).slice(0, 6);

  // Nav links "How it works" / "FAQ" / "New to Ecomdy" go to /help#video, #popular and #new-here: scroll to that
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
      // Why Ecomdy is a full-width band with its own top padding: start exactly at its top edge, so the band
      // above (and the line between them) stays out of view.
      const y = id === "popular" && h + 64 < room ? top - header - (room - h) / 2 : id === "why" ? top - header : top - header - 32;
      window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
      history.replaceState(history.state, "", BASE + location.pathname + location.search);
    };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [location.key, location.hash, location.pathname, location.search, data.data]);

  useEffect(() => { document.title = tabTitle(); }, []); // tab shows just "HiDY" (user, 2026-12-17)
  // Intro animation on the first visit only (see lib/intro): the hero's parts rise in one after another.
  const intro = useIntro(true);
  // Tell the layout the sections are on the page, so Back can return to the spot you left (SiteLayout).
  useEffect(() => {
    if (!data.loading) window.dispatchEvent(new Event(HOME_READY));
  }, [data.loading]);

  // Under the hero's message box (the user's FAQ, kept from v1): the most-read questions. Trust line removed (user, 2026-12-16).
  const heroBelow = (
    <>
      <section aria-labelledby="popular" className={s.heroPopular}>
        <div className={s.heroPopularHead}>
          <h2 id="popular" className={s.heroPopularTitle}>FAQ</h2>
        </div>
        {data.loading ? (
          <Skeleton lines={3} block={52} columns={mobile ? 1 : 2} />
        ) : (
          faq.length > 0 && (

            <ol className={s.heroQuestions} style={{ gridTemplateRows: mobile ? undefined : `repeat(${Math.ceil(faq.length / 2)}, 1fr)` }}>
              {faq.map((a, i) => {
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
        {!data.loading && articles && articles.length > 0 && (
          <div className={s.faqMore}>
            <span>
              The {faq.length} most-read questions
            </span>
            <Link to="/help/articles" className={s.faqAll}>
              All {articles.length} articles <ChevronRightIcon size={16} />
            </Link>
          </div>
        )}
      </section>
      {data.error && <ErrorState message="Couldn't load help articles. You can still ask us in the box above." onRetry={data.retry} />}
    </>
  );

  return (
    <>
      <div className={[s.hero, chat.engine.items.length > 0 && s.heroChat].filter(Boolean).join(" ")}>
        <HeroChat intro={intro} below={heroBelow} />
      </div>

      {/* Each section sits on its own full-width band (white / grey), so the page reads as separate parts. */}
      <div className={`${s.band} ${s.bandGrey}`}>
        <div className={s.bandInner}><VideoSection /></div>
      </div>

      {/* Full-width brand band of its own (no grey band wrapper). */}
      <WhyEcomdy />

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
