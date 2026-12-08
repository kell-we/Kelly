import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { api, customerStatusLabel } from "@shared/api";
import type { Agent, Conversation } from "@shared/types";
import { Button } from "@shared/components";
import { useChat } from "../chat/ChatContext";
import { useSession } from "../auth/session";
import { useLoad } from "../lib/useLoad";
import { formatWhen, groupConversations, issueLabel, lastTeamMessage, personOn, statusTone, teamName, titleOf } from "../lib/conversations";
import { EmptyState, ErrorState, Skeleton } from "../components/States";
import { ChatIcon, ChevronRightIcon } from "../components/Icons";
import s from "./AccountPage.module.css";

type Tab = "cases" | "requests" | "past";
const TABS: { id: Tab; label: string; hint: string; empty: string }[] = [
  { id: "cases", label: "Cases with the team", hint: "A person from the team is working on these.", empty: "No cases with the team right now." },
  { id: "requests", label: "Requests", hint: "The assistant couldn't solve these. Someone from the team will pick them up.", empty: "No requests waiting." },
  { id: "past", label: "Past chats", hint: "Finished chats. Open one to read it again.", empty: "No past chats yet." },
];

/**
 * Signed-in customer home (/help/account). Brief (system skill, section 5): past chats, requests (what the
 * bot couldn't solve, with status and replies) and cases with the team (a person is working on it).
 * Layout: greeting → "needs your reply" notice (only when something waits on the customer) → one tabbed
 * list, every item the same row style → one account card on the side. Not in Figma yet.
 */
export function AccountPage() {
  const { customer, signOut } = useSession();
  const chat = useChat();
  const data = useLoad(
    () => Promise.all([api.listMyConversations(customer!.email), api.listAgents(), api.listProducts()]),
    [customer?.email],
  );
  const [tab, setTab] = useState<Tab | null>(null);
  useEffect(() => { document.title = "Your account · Support Center"; }, []);
  if (!customer) return null; // RequireSignIn handles signed-out visitors

  const [conversations, agents = [], products = []] = data.data ?? [];
  const groups = conversations ? groupConversations(conversations) : null;
  const myProducts = products.filter((p) => customer.productIds.includes(p.id));
  // Open on the first tab that has something in it.
  const current: Tab = tab ?? (groups ? (TABS.find((t) => groups[t.id].length > 0)?.id ?? "cases") : "cases");

  return (
    <div className={s.page}>
      <header className={s.head}>
        <div className={s.hello}>
          <span className={s.avatar} aria-hidden="true">{customer.firstName[0]}</span>
          <div>
            <h1 className={s.h1}>Hi {customer.firstName}</h1>
            <p className={s.sub}>Your chats and requests with Ecomdy support.</p>
          </div>
        </div>
        <Button onClick={() => chat.open()}><ChatIcon size={18} /> Start a new chat</Button>
      </header>

      {data.loading ? (
        <Skeleton lines={4} block={64} />
      ) : data.error || !groups ? (
        <ErrorState message="Couldn't load your chats." onRetry={data.retry} />
      ) : (
        <div className={s.grid}>
          <div className={s.main}>
            {/* Only when the team is waiting on the customer */}
            {groups.needsReply.map((c) => {
              const msg = lastTeamMessage(c);
              return (
                <Link key={c.id} to={`/help/account/chats/${c.id}`} className={s.notice}>
                  <span className={s.noticeDot} aria-hidden="true" />
                  <span className={s.noticeText}>
                    <strong>{personOn(c, agents)?.firstName ?? "The team"} needs your reply</strong>
                    {msg && <span className={s.noticeQuote}>“{msg.text}”</span>}
                  </span>
                  <span className={s.noticeAction}>Reply <ChevronRightIcon size={16} /></span>
                </Link>
              );
            })}

            {conversations!.length === 0 ? (
              <EmptyState action={<Button onClick={() => chat.open()}>Chat with us</Button>}>
                You haven't asked us anything yet. Your chats and requests will show up here.
              </EmptyState>
            ) : (
              <Tabs current={current} onChange={setTab} counts={{ cases: groups.cases.length, requests: groups.requests.length, past: groups.past.length }}>
                {(t) => groups[t.id].length === 0
                  ? <p className={s.none}>{t.empty}</p>
                  : <ul className={s.rows}>{groups[t.id].map((c) => <Row key={c.id} c={c} agents={agents} />)}</ul>}
              </Tabs>
            )}
          </div>

          <aside className={s.side} aria-labelledby="acct">
            <h2 id="acct" className={s.h3}>Your account</h2>
            <dl className={s.details}>
              <dt>Email</dt><dd>{customer.email}</dd>
              <dt>Products</dt><dd>{myProducts.length ? myProducts.map((p) => p.name).join(", ") : "None yet"}</dd>
            </dl>
            <p className={s.sideText}>
              The team replies in the same chat. If you've left, we also email the reply to you.
            </p>
            <Button variant="secondary" fullWidth onClick={signOut}>Sign out</Button>
          </aside>
        </div>
      )}
    </div>
  );
}

/** Tabs (WAI-ARIA tabs pattern: arrow keys move between tabs). */
function Tabs({ current, onChange, counts, children }: {
  current: Tab; onChange: (t: Tab) => void; counts: Record<Tab, number>;
  children: (t: (typeof TABS)[number]) => React.ReactNode;
}) {
  const id = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const active = TABS.find((t) => t.id === current)!;
  function onKey(e: KeyboardEvent) {
    const i = TABS.findIndex((t) => t.id === current);
    const next = e.key === "ArrowRight" ? (i + 1) % TABS.length : e.key === "ArrowLeft" ? (i - 1 + TABS.length) % TABS.length : -1;
    if (next < 0) return;
    e.preventDefault();
    onChange(TABS[next].id);
    refs.current[TABS[next].id]?.focus();
  }
  return (
    <section className={s.panelCard}>
      <div role="tablist" aria-label="Your conversations" className={s.tabs} onKeyDown={onKey}>
        {TABS.map((t) => (
          <button
            key={t.id}
            ref={(el) => { refs.current[t.id] = el; }}
            type="button"
            role="tab"
            id={`${id}-${t.id}`}
            aria-selected={t.id === current}
            aria-controls={`${id}-panel`}
            tabIndex={t.id === current ? 0 : -1}
            className={s.tab}
            onClick={() => onChange(t.id)}
          >
            {t.label} <span className={s.count}>{counts[t.id]}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${current}`} className={s.panel}>
        <p className={s.hint}>{active.hint}</p>
        {children(active)}
      </div>
    </section>
  );
}

function Row({ c, agents }: { c: Conversation; agents: Agent[] }) {
  const person = personOn(c, agents);
  return (
    <li>
      <Link to={`/help/account/chats/${c.id}`} className={s.row}>
        <span className={s.rowText}>
          <span className={s.rowTitle}>{titleOf(c)}</span>
          <span className={s.rowMeta}>
            {[c.issueType && issueLabel[c.issueType], person && teamName(person), `Updated ${formatWhen(c.updatedAt)}`].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className={`${s.badge} ${s[statusTone[c.status]]}`}>{customerStatusLabel[c.status]}</span>
        <ChevronRightIcon size={18} className={s.chevron} />
      </Link>
    </li>
  );
}
