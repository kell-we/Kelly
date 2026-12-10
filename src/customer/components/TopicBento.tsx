import { useId, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { Article, HelpService } from "@shared/types";
import { ArrowUpIcon, ClockIcon, SparklesIcon, TopicIcon } from "./Icons";
import s from "./TopicBento.module.css";

interface TopicBentoProps {
  topics: HelpService[];
  articles: Article[];
  /** Most-read articles in order. The first one's topic becomes the big "Most asked" tile. */
  popular: Article[];
  /** "Can't see your topic?" tile: opens the chat with the question already sent. */
  onAsk: (question: string) => void;
}

/** D1 "Browse by topic" bento (Figma v4 `965:1000`): feature tile + topic tiles + ask tile. */
export function TopicBento({ topics, articles, popular, onAsk }: TopicBentoProps) {
  const countFor = (id: string) => articles.filter((a) => a.serviceId === id).length;
  const articlesLabel = (n: number) => `${n} ${n === 1 ? "article" : "articles"}`;

  // "Most asked" = the topic of the most-read article (TO CONFIRM with real data). Falls back to the first topic.
  const featured = topics.find((t) => t.id === popular[0]?.serviceId) ?? topics[0];
  const rest = topics.filter((t) => t !== featured);
  const mostRead = popular.find((a) => a.serviceId === featured?.id) ?? articles.find((a) => a.serviceId === featured?.id);

  return (
    <ul className={s.bento}>
      {featured && (
        <li className={s.featureCell}>
          <Link to={`/help/services/${featured.slug}`} className={s.feature}>
            <span className={s.featureHead}>
              <span className={s.featureIcon}><TopicIcon slug={featured.slug} size={24} /></span>
              <span className={s.mostAsked}>Most asked</span>
            </span>
            <span className={s.featureTitle}>{featured.name}</span>
            <span className={s.featureDesc}>{featured.description}</span>

            {featured.slug === "top-up-and-payments" && <TopUpPreview />}

            <span className={s.featureFoot}>
              <span className={s.count}>{articlesLabel(countFor(featured.id))}</span>
              {mostRead && <span className={s.mostRead}> · Most read: {mostRead.title}</span>}
            </span>
          </Link>
        </li>
      )}

      {rest.map((t) => (
        <li key={t.id}>
          <Link to={`/help/services/${t.slug}`} className={s.tile}>
            <span className={s.tileIcon}><TopicIcon slug={t.slug} size={22} /></span>
            <span className={s.tileTitle}>{t.name}</span>
            <span className={s.tileDesc}>{t.description}</span>
            <span className={s.count}>{articlesLabel(countFor(t.id))}</span>
          </Link>
        </li>
      ))}

      <li>
        <AskTile onAsk={onAsk} />
      </li>
    </ul>
  );
}

/**
 * Illustration of what this topic helps with: a sample USDT top-up being checked. Not the customer's real data,
 * so it's hidden from screen readers. TO CONFIRM: keep as an illustration, or show the customer's own latest
 * top-up once they can sign in.
 */
function TopUpPreview() {
  return (
    <span className={s.preview} aria-hidden="true">
      <span className={s.previewTop}>
        <span>
          <span className={s.previewTitle}>Top-up · USDT</span>
          <span className={s.previewMeta}>$500.00 · sent today at 9:12</span>
        </span>
        <span className={s.pending}>Pending</span>
      </span>
      <span className={s.progress}><span className={s.progressFill} /></span>
      <span className={s.previewHint}><ClockIcon size={16} /> Being checked: transaction ID and receipt received</span>
    </span>
  );
}

/** "Can't see your topic?" Same rule as the main Ask box: always enabled, checks for text on click. */
function AskTile({ onAsk }: { onAsk: (q: string) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const q = value.trim();
    if (!q) { setError(true); input.current?.focus(); return; }
    setError(false);
    onAsk(q);
    setValue("");
  }

  return (
    <form className={s.ask} onSubmit={submit} noValidate aria-labelledby={`${id}-title`}>
      <span className={s.tileIcon}><SparklesIcon size={22} /></span>
      <span>
        <h3 id={`${id}-title`} className={s.askTitle}>Can't see your topic?</h3>
        <p className={s.tileDesc}>Ask the assistant instead.</p>
      </span>
      <div className={[s.askField, error && s.askInvalid].filter(Boolean).join(" ")}>
        <label htmlFor={id} className="sr-only">Your question</label>
        <input
          ref={input}
          id={id}
          className={s.askInput}
          placeholder="Type your question…"
          autoComplete="off"
          enterKeyHint="send"
          value={value}
          aria-invalid={error || undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => { setValue(e.target.value); if (error) setError(false); }}
        />
        <button type="submit" className={s.askSend} aria-label="Ask the assistant">
          <ArrowUpIcon size={18} />
        </button>
      </div>
      {error && <p id={`${id}-err`} className={s.askError} role="alert">⚠ Type your question first</p>}
    </form>
  );
}
