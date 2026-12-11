import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Article, HelpService } from "@shared/types";
import { formatDate, formatRecentDate } from "../lib/format";
import {
  ArrowRightIcon, ChevronRightIcon, SparklesIcon,
} from "./Icons";
import s from "./HomeSections.module.css";

/* ------------------------------------------------------------------------------------------------
 * 2. Recently updated: what changed, newest first. Each row: date (relative within a week, full date on
 *    hover) · title + "New" / "Updated" tag. Link to every update.
 * ---------------------------------------------------------------------------------------------- */
export function RecentlyUpdated({ articles }: { articles: Article[] }) {
  const recent = [...articles].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  if (recent.length === 0) return null;
  return (
    <section aria-labelledby="recent" className={s.recent}>
      <div>
        <p className={s.eyebrow}>What's new</p>
        <h2 id="recent" className={s.h2}>Recently updated</h2>
        <p className={s.sub}>Rules and payment methods change. Here's what changed in our guides lately.</p>
        <Link to="/help/articles?sort=updated" className={s.allUpdates}>
          See all updates <ArrowRightIcon size={16} />
        </Link>
      </div>
      <ul className={s.changelog}>
        {recent.map((a) => (
          <li key={a.id}>
            <Link to={`/help/articles/${a.slug}`} className={s.logRow}>
              <time dateTime={a.updatedAt} title={formatDate(a.updatedAt)} className={s.logDate}>{formatRecentDate(a.updatedAt)}</time>
              <span className={s.logTitle}>{a.title}</span>
              <span className={[s.logTag, a.change?.kind === "new" ? s.logTagNew : s.logTagUpdated].join(" ")}>
                {a.change?.kind === "new" ? "New" : "Updated"}
              </span>
              <ChevronRightIcon size={18} className={s.logChevron} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------------
 * 3. New to Ecomdy: centred heading, then the guides as three illustrated cards.
 * ---------------------------------------------------------------------------------------------- */
/** Shows the word "Ecomdy" in brand red inside a title (small brand accent, New to Ecomdy section only). */
function RedBrand({ text }: { text: string }) {
  return <>{text.split(/(Ecomdy)/).map((part, i) => (part === "Ecomdy" ? <span key={i} className={s.red}>{part}</span> : part))}</>;
}

/* Small illustrations at the bottom of each guide card (sample content, decorative, hidden from screen readers).
   Each shows the kind of help the guide gives, using only things the product really does. */
function ServiceArt() {
  return (
    <span className={s.art} aria-hidden="true">
      <span className={s.artPanel}>
        <span className={s.artBubbleMe}>I'm new to TikTok ads. Where do I start?</span>
        <span className={s.artBubbleBot}><SparklesIcon size={14} /> Here's the guide that helps you pick a service.</span>
      </span>
    </span>
  );
}
function EcomdyArt() {
  return (
    <span className={s.art} aria-hidden="true">
      <span className={s.artPanel}>
        <span className={s.artRow}>
          <span className={s.artLogo}>B</span>
          <span className={s.artRowText}><strong>Brightway Ads</strong><small>TikTok ad account</small></span>
          <span className={s.artActive}>Active</span>
        </span>
        <span className={s.artRow}>
          <span className={s.artLogo}>$</span>
          <span className={s.artRowText}><strong>Top-up arrived</strong><small>USDT · today</small></span>
        </span>
      </span>
    </span>
  );
}
function PricingArt() {
  return (
    <span className={s.art} aria-hidden="true">
      <span className={s.artPanel}>
        <span className={s.artDocTitle}>Pricing</span>
        <span className={s.artShort}>Short answer</span>
        <span className={s.artLine} style={{ width: "92%" }} />
        <span className={s.artLine} style={{ width: "78%" }} />
        <span className={s.artLine} style={{ width: "64%" }} />
      </span>
    </span>
  );
}
function GuideArt({ slug }: { slug: string }) {
  if (slug === "which-service-fits-me") return <ServiceArt />;
  if (slug === "pricing") return <PricingArt />;
  return <EcomdyArt />;
}

/**
 * New to Ecomdy (pre-sales), straight on the page (no frame): centred eyebrow, headline and text, then the guides
 * as three tinted cards (title + one line at the top, a small illustration at the bottom; each card is one link),
 * "All guides" sits under the heading. (The email strip "Not sure where to start?" was removed, user 2026-12-11.)
 */
export function NewToEcomdy({ service, articles }: { service: HelpService; articles: Article[] }) {
  // Cards pop in (slowly, one after another) once a third of the row is on screen; they reset when the row is
  // completely off screen, so it plays again next time. Reduced motion: shown straight away (see the CSS).
  const cards = useRef<HTMLUListElement>(null);
  const [cardsIn, setCardsIn] = useState(false);
  useEffect(() => {
    const el = cards.current;
    if (!el) return;
    const show = new IntersectionObserver(([e]) => { if (e.isIntersecting) setCardsIn(true); }, { threshold: 0.33 });
    const hide = new IntersectionObserver(([e]) => { if (!e.isIntersecting) setCardsIn(false); });
    show.observe(el);
    hide.observe(el);
    return () => { show.disconnect(); hide.disconnect(); };
  }, []);
  return (
    <section aria-labelledby="new-here" className={s.newSection}>
      <div className={s.newHead}>
        <p className={s.eyebrow}>New customers</p>
        <h2 id="new-here" className={s.newTitle}>Just getting <span className={s.red}>started?</span></h2>
        <p className={s.newText}>{service.description}</p>
        <Link to={`/help/services/${service.slug}`} className={`${s.allLink} ${s.newAll}`}>
          All guides for new customers <ArrowRightIcon size={16} />
        </Link>
      </div>
      <ul ref={cards} className={[s.newCards, cardsIn && s.cardsIn].filter(Boolean).join(" ")}>
        {articles.map((a, i) => (
          <li key={a.id}>
            <Link to={`/help/articles/${a.slug}`} className={`${s.newCard} ${s[`tint${i % 3}`]}`}>
              <span className={s.newCardTitle}><RedBrand text={a.title} /></span>
              <span className={s.newCardText}>{a.summary}</span>
              <GuideArt slug={a.slug} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
