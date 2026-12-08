import { useId, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { Article, HelpService } from "@shared/types";
import { Button } from "@shared/components";
import { formatDate } from "../lib/format";
import {
  ArrowRightIcon, BuildingIcon, ChevronRightIcon, CompassIcon, TagIcon,
} from "./Icons";
import s from "./HomeSections.module.css";

/* ------------------------------------------------------------------------------------------------
 * 2. Recently updated: changelog-style list (date · title · topic), no cards.
 * ---------------------------------------------------------------------------------------------- */
export function RecentlyUpdated({ articles, services }: { articles: Article[]; services: HelpService[] }) {
  const recent = [...articles].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  if (recent.length === 0) return null;
  return (
    <section aria-labelledby="recent" className={s.recent}>
      <div className={s.recentIntro}>
        <p className={s.eyebrow}>What's new</p>
        <h2 id="recent" className={s.h2}>Recently updated</h2>
        <p className={s.sub}>Rules and payment methods change. These guides changed most recently.</p>
      </div>
      <ul className={s.changelog}>
        {recent.map((a) => {
          const service = services.find((sv) => sv.id === a.serviceId);
          return (
            <li key={a.id}>
              <Link to={`/help/articles/${a.slug}`} className={s.logRow}>
                <time dateTime={a.updatedAt} className={s.logDate}>{formatDate(a.updatedAt)}</time>
                <span className={s.logTitle}>{a.title}</span>
                {service && <span className={s.logTopic}>{service.name}</span>}
                <ChevronRightIcon size={18} className={s.logChevron} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------------
 * 3. New to Ecomdy: one split panel. Left = pitch + "Talk to us" (opens the chat with the topic chosen);
 *    right = the "New to Ecomdy" guides as icon rows.
 * ---------------------------------------------------------------------------------------------- */
function NewIcon({ slug }: { slug: string }) {
  if (slug === "which-service-fits-me") return <CompassIcon size={20} />;
  if (slug === "pricing") return <TagIcon size={20} />;
  return <BuildingIcon size={20} />;
}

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
function EmailCapture() {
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
      <label htmlFor={id} className={s.captureLabel}>Leave your email and our team will get in touch.</label>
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
        <Button type="submit" loading={state === "sending"} loadingLabel="Sending…" className={s.captureButton}>
          Get in touch
        </Button>
      </div>
      {error && <p id={`${id}-err`} className={s.captureError} role="alert">⚠ {error}</p>}
    </form>
  );
}

export function NewToEcomdy({ service, articles }: { service: HelpService; articles: Article[] }) {
  return (
    <section aria-labelledby="new-here" className={s.newPanel}>
      <div className={s.pitch}>
        <p className={s.eyebrow}>New customers</p>
        <h2 id="new-here" className={s.pitchTitle}>Just getting <span className={s.red}>started?</span></h2>
        <p className={s.pitchText}>{service.description}</p>
        <EmailCapture />
        <div className={s.pitchActions}>
          <Link to={`/help/services/${service.slug}`} className={s.allLink}>
            All guides for new customers <ArrowRightIcon size={16} />
          </Link>
        </div>
      </div>
      <ul className={s.guides}>
        {articles.map((a) => (
          <li key={a.id}>
            <Link to={`/help/articles/${a.slug}`} className={s.guide}>
              <span className={s.guideIcon}><NewIcon slug={a.slug} /></span>
              <span className={s.guideText}>
                <span className={s.guideTitle}><RedBrand text={a.title} /></span>
                <span className={s.guideSummary}>{a.summary}</span>
              </span>
              <ArrowRightIcon size={18} className={s.guideArrow} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
