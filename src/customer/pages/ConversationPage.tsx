import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, customerStatusLabel } from "@shared/api";
import type { Agent, Conversation } from "@shared/types";
import { Button } from "@shared/components";
import { useSession } from "../auth/session";
import { useLoad } from "../lib/useLoad";
import { formatWhen, issueLabel, personOn, statusTone, teamName, titleOf } from "../lib/conversations";
import { EmptyState, ErrorState, Skeleton } from "../components/States";
import { ArrowUpIcon, ChevronRightIcon, SparklesIcon } from "../components/Icons";
import s from "./ConversationPage.module.css";

/**
 * One chat, request or case, opened from the account page (/help/account/chats/:id).
 * The same conversation as in the product chat: the customer can read every message and reply here.
 * TO CONFIRM: replying to a solved chat reopens it (the fake API puts it back in the team's queue).
 */
export function ConversationPage() {
  const { id = "" } = useParams();
  const { customer } = useSession();
  const data = useLoad(() => Promise.all([api.getConversation(id), api.listAgents()]), [id]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  useEffect(() => { if (data.data) setConversation(data.data[0]); }, [data.data]);
  const agents = data.data?.[1] ?? [];

  useEffect(() => {
    if (conversation) document.title = `${titleOf(conversation)} · Support Center`;
  }, [conversation]);

  // Only the customer's own conversations (the real backend will enforce this).
  const notMine = conversation && customer && conversation.customer.email !== customer.email;

  return (
    <div className={s.page}>
      <nav aria-label="Breadcrumb" className={s.crumbs}>
        <Link to="/help/account">Your account</Link>
        <ChevronRightIcon size={14} aria-hidden="true" />
        <span aria-current="page">Conversation</span>
      </nav>

      {data.loading ? (
        <Skeleton lines={4} block={72} />
      ) : data.error || notMine || !conversation ? (
        data.error && !/not found/i.test(data.error.message)
          ? <ErrorState message="Couldn't load this conversation." onRetry={data.retry} />
          : <EmptyState action={<Button href="/help/account">Back to your account</Button>}>We couldn't find this conversation.</EmptyState>
      ) : (
        <Thread c={conversation} agents={agents} onUpdate={setConversation} />
      )}
    </div>
  );
}

function Thread({ c, agents, onUpdate }: { c: Conversation; agents: Agent[]; onUpdate: (c: Conversation) => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [c.messages.length]);
  const person = personOn(c, agents);

  return (
    <div className={s.layout}>
      <section className={s.chat} aria-labelledby="conv-title">
        <header className={s.head}>
          <div className={s.headText}>
            <h1 id="conv-title" className={s.h1}>{titleOf(c)}</h1>
            <p className={s.meta}>
              {c.issueType ? `${issueLabel[c.issueType]} · ` : ""}Started {formatWhen(c.createdAt)}
            </p>
          </div>
          <span className={`${s.badge} ${s[statusTone[c.status]]}`}>{customerStatusLabel[c.status]}</span>
        </header>

        <div className={s.log} role="log" aria-label="Messages">
          {c.messages.map((m, i) => {
            const joined = m.from === "team" && !c.messages.slice(0, i).some((x) => x.from === "team");
            const agent = agents.find((a) => a.id === m.agentId);
            return (
              <div key={m.id}>
                {joined && <p className={s.joined}><span />{agent?.firstName ?? "Someone"} from the support team joined<span /></p>}
                {m.from === "customer" ? (
                  <div className={s.mine}>
                    <p className={`${s.bubble} ${s.customer}`}>{m.text}</p>
                    <span className={s.time}>You · {formatWhen(m.sentAt)}</span>
                  </div>
                ) : m.from === "bot" ? (
                  <div className={s.theirs}>
                    <span className={s.botIcon} aria-hidden="true"><SparklesIcon size={16} /></span>
                    <div>
                      <p className={`${s.bubble} ${s.bot}`}>{m.text}</p>
                      <span className={s.time}>Assistant · {formatWhen(m.sentAt)}</span>
                    </div>
                  </div>
                ) : (
                  <div className={s.theirs}>
                    <span className={s.teamIcon} aria-hidden="true">{agent?.firstName[0] ?? "S"}</span>
                    <div>
                      <div className={`${s.bubble} ${s.team}`}>
                        <span className={s.teamName}>{teamName(agent)}</span>
                        {m.text}
                      </div>
                      <span className={s.time}>{formatWhen(m.sentAt)}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <div ref={end} />
        </div>

        <Reply c={c} onUpdate={onUpdate} />
      </section>

      <aside className={s.side} aria-label="About this conversation">
        <div className={s.sideCard}>
          <h2 className={s.h3}>Who's helping</h2>
          {person ? (
            <p className={s.person}><span className={s.teamIcon} aria-hidden="true">{person.firstName[0]}</span>{teamName(person)}</p>
          ) : c.status === "solved" || c.status === "closed" ? (
            <p className={s.sideText}>The assistant solved this one.</p>
          ) : (
            <p className={s.sideText}>The team has your request. Someone will pick it up and reply here.</p>
          )}
        </div>
        <div className={s.sideCard}>
          <h2 className={s.h3}>Details</h2>
          <dl className={s.details}>
            <dt>Status</dt><dd>{customerStatusLabel[c.status]}</dd>
            {c.issueType && (<><dt>Topic</dt><dd>{issueLabel[c.issueType]}</dd></>)}
            <dt>Started</dt><dd>{formatWhen(c.createdAt)}</dd>
            <dt>Last update</dt><dd>{formatWhen(c.updatedAt)}</dd>
          </dl>
        </div>
      </aside>
    </div>
  );
}

/** Reply box. Always enabled; checks for text on click (same rule as the other forms). */
function Reply({ c, onUpdate }: { c: Conversation; onUpdate: (c: Conversation) => void }) {
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");
  const [empty, setEmpty] = useState(false);
  const finished = c.status === "solved" || c.status === "closed";

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) { setEmpty(true); input.current?.focus(); return; }
    setEmpty(false); setState("sending");
    try {
      const updated = await api.sendCustomerMessage(c.id, text.trim());
      onUpdate({ ...updated, messages: [...updated.messages] });
      setText(""); setState("idle");
    } catch {
      setState("error");
    }
  }

  return (
    <form className={s.reply} onSubmit={send} noValidate>
      {finished && <p className={s.finished}>This chat is {customerStatusLabel[c.status].toLowerCase()}. Still need help? Write below and the team will pick it up again.</p>}
      <label htmlFor={id} className="sr-only">Your reply</label>
      <div className={[s.field, empty && s.fieldInvalid].filter(Boolean).join(" ")}>
        <textarea
          ref={input}
          id={id}
          rows={2}
          className={s.textarea}
          placeholder={c.status === "waiting_for_customer" ? "Reply to the team…" : "Write a message…"}
          value={text}
          aria-invalid={empty || undefined}
          aria-describedby={empty ? `${id}-err` : undefined}
          onChange={(e) => { setText(e.target.value); if (empty) setEmpty(false); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
        />
        <button type="submit" className={s.send} aria-label="Send" disabled={state === "sending"}>
          <ArrowUpIcon size={18} />
        </button>
      </div>
      {empty && <p id={`${id}-err`} className={s.err} role="alert">⚠ Type a message first</p>}
      {state === "error" && <p className={s.err} role="alert">⚠ Your message didn't send. Check your connection and try again.</p>}
      <p className={s.hint}>Enter to send · Shift + Enter for a new line</p>
    </form>
  );
}
