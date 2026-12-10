import { useEffect, useId, useRef, useState, type FormEvent } from "react";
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
              <span className={s.logMain}>
                <span className={s.logTitle}>{a.title}</span>
                <span className={[s.logTag, a.change?.kind === "new" ? s.logTagNew : s.logTagUpdated].join(" ")}>
                  {a.change?.kind === "new" ? "New" : "Updated"}
                </span>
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
 * 3. New to Ecomdy: centred heading, the guides as three illustrated cards, then email capture.
 * ---------------------------------------------------------------------------------------------- */
/** Shows the word "Ecomdy" in brand red inside a title (small brand accent, New to Ecomdy section only). */
function RedBrand({ text }: { text: string }) {
  return <>{text.split(/(Ecomdy)/).map((part, i) => (part === "Ecomdy" ? <span key={i} className={s.red}>{part}</span> : part))}</>;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * "Leave your email" for people new to Ecomdy (pre-sales). Always enabled; checks the email on click.
 * TO CONFIRM: where the email goes (sales team / CRM?), how fast they reply, and consent / privacy wording.
 * No backend yet, so sending is simulated and nothing is stored.
 */
function EmailCapture({ hideLabel = false }: { hideLabel?: boolean }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setError("Enter an email like name@company.com");
      input.current?.focus();
      return;
    }
    setError(undefined);
    setState("sending");
    window.setTimeout(() => setState("sent"), 700); // placeholder until the backend exists
  }

  if (state === "sent") {
    return (
      <div className={s.sent} role="status">
        <span className={s.sentIcon} aria-hidden="true">✓</span>
        <span>
          <strong>Thanks, we've got it.</strong> Our team will email you at <strong>{email.trim()}</strong>.{" "}
          <button type="button" className={s.textButton} onClick={() => { setState("idle"); setEmail(""); }}>
            Use a different email
          </button>
        </span>
      </div>
    );
  }

  return (
    <form className={s.capture} onSubmit={submit} noValidate>
      <label htmlFor={id} className={hideLabel ? "sr-only" : s.captureLabel}>Leave your email and our team will get in touch.</label>
      <div className={[s.captureField, error && s.captureInvalid].filter(Boolean).join(" ")}>
        <input
          ref={input}
          id={id}
          type="email"
          className={s.captureInput}
          placeholder="name@company.com"
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          value={email}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => { setEmail(e.target.value); if (error) setError(undefined); }}
        />
        {/* Round arrow button, like the Ask and search buttons. Sending: spinner, disabled. */}
        <button
          type="submit"
          className={s.captureButton}
          disabled={state === "sending"}
          aria-label={state === "sending" ? "Sending…" : "Get in touch"}
          title="Get in touch"
        >
          {state === "sending" ? <span className={s.captureSpinner} aria-hidden="true" /> : <ArrowRightIcon size={18} />}
        </button>
      </div>
      {error && <p id={`${id}-err`} className={s.captureError} role="alert">⚠ {error}</p>}
    </form>
  );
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
 * then a contact strip with the email capture. "All guides" sits under the heading.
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
      {/* Contact row under the cards: text on the left, email field on the right */}
      <div className={s.newFoot}>
        <div className={s.newFootText}>
          <p className={s.newFootTitle}>Not sure where to start?</p>
          <p className={s.newFootSub}>Leave your email and our team will get in touch.</p>
        </div>
        <EmailCapture hideLabel />
      </div>
    </section>
  );
}
