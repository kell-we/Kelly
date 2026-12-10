import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import type { IssueType } from "@shared/types";
import { AnswerModal } from "../components/AnswerModal";
import { Dropdown } from "../components/Dropdown";
import { StatCards, StatCardsLoading, statIcons } from "../components/StatCards";
import { isPeriod, loadCommonIssues, markAnswered, periods, type CommonIssuesData, type Period } from "../lib/commonIssues";
import { library } from "../lib/library";
import { me } from "../lib/me";
import { changed, useRequestsVersion } from "../lib/store";
import { usePresent } from "../lib/motion";
import s from "./Inbox.module.css";
import c from "./CommonIssues.module.css";

/**
 * A7c · Common issues (Ecomdy). Problems across ALL partners, without reading any private chat.
 * Privacy: topics and counts only. No customer words, emails, partner staff names or partner request ids;
 * "Asked by" is a number of partners, never names.
 * Layout (Bel, 10 Dec 2026): same as the other list pages (Escalated): title + subtitle, filter chips, 3 stat tiles,
 * then white card rows. "Chatbot answered" is a % with a small main-colour bar (no amber / red / green pills).
 * Action: "Write a technical answer": saved with Ecomdy's scope, so every partner sees it read-only under
 * Answer library → Technical answers ("From the dev team"). Partners keep writing their own chatbot answers.
 * Filters live in the address (?period=month&product=Top-up).
 */

/** `period`: which period the state belongs to. A new period never shows the old period's numbers. */
type State = { kind: "loading" } | { kind: "error"; message: string; period: Period } | { kind: "ready"; data: CommonIssuesData; period: Period };

/** What the modal is answering: a topic in the table, or a missed question (which then leaves the box). */
interface Writing { topic: string; issueType: IssueType | null; missedId?: string }

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : "Something went wrong. Try again.");

export function CommonIssues() {
  const [params, setParams] = useSearchParams();
  const period: Period = isPeriod(params.get("period")) ? (params.get("period") as Period) : "week";
  const [state, setState] = useState<State>({ kind: "loading" });
  const [writing, setWriting] = useState<Writing | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const toast = usePresent(notice); // fades out for 150ms after it's cleared

  const load = useCallback(async (): Promise<State> => {
    try {
      return { kind: "ready", data: await loadCommonIssues(period), period };
    } catch (err) {
      return { kind: "error", message: errorText(err), period };
    }
  }, [period]);

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    load().then(setState);
  }, [load]);

  // Load on a new period; re-read quietly after an answer is saved.
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    load().then((next) => {
      if (!live) return;
      // A failed QUIET refresh (same period) keeps what's on screen; a new period shows its own result.
      setState((prev) => (next.kind === "error" && prev.kind === "ready" && prev.period === period ? prev : next));
    });
    return () => { live = false; };
  }, [load, version, period]);

  function setParam(key: "period" | "product", value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
    setNotice(null);
  }

  // Switching period: loading until that period's numbers arrive.
  const shown: State = state.kind !== "loading" && state.period !== period ? { kind: "loading" } : state;
  const data = shown.kind === "ready" ? shown.data : null;
  const product = data?.productNames.includes(params.get("product") ?? "") ? params.get("product")! : "";
  const rows = data ? data.issues.filter((r) => !product || r.product === product).sort((a, b) => b.requests - a.requests) : [];
  const missed = data ? data.missed.filter((m) => !product || m.product === product).sort((a, b) => b.count - a.count) : [];
  const periodLabel = periods.find((p) => p.id === period)!.label.toLowerCase();

  const total = rows.reduce((n, r) => n + r.requests, 0);
  // Overall share the chatbot answered: each topic weighted by its requests.
  const botShare = total ? Math.round((rows.reduce((n, r) => n + r.requests * r.botRate, 0) / total) * 100) : 0;
  const periodTitle = periods.find((p) => p.id === period)!.label; // "This week"

  return (
    <main className={`${s.inbox} ${s.listPage}`}>
      <header className={s.header}>
        <div className={s.titleBlock}>
          <h1>Common issues</h1>
          <p className={s.subtitle}>
            {data && `${rows.length} ${rows.length === 1 ? "topic" : "topics"} · `}{periodTitle}
          </p>
        </div>
        <div className={s.filters}>
          <Dropdown chip label="Time" value={period} onChange={(v) => setParam("period", v === "week" ? "" : v)}
            options={periods.map((p) => ({ value: p.id, label: p.label }))} />
          {data && (
            <Dropdown chip label="Product" value={product} onChange={(v) => setParam("product", v)}
              options={[{ value: "", label: "All products" }, ...data.productNames.map((n) => ({ value: n, label: n }))]} />
          )}
        </div>
      </header>

      {shown.kind === "loading" && <StatCardsLoading labels={[`Requests ${periodLabel}`, "Topics", "Chatbot answered"]} />}
      {data && (
        <StatCards
          cards={[
            { label: `Requests ${periodLabel}`, value: total, icon: statIcons.requests },
            { label: "Topics", value: rows.length, icon: statIcons.topics,
              note: missed.length ? `${missed.length} missed by the chatbot` : undefined },
            { label: "Chatbot answered", value: `${botShare}%`, icon: statIcons.bot },
          ]}
        />
      )}

      <section className={s.panel} aria-label="Common issues">
        {toast.item && (
          <p key={toast.item} className={`${s.noticeOk} ${toast.leaving ? "motion-leave" : "motion-toast"}`} role={toast.leaving ? undefined : "status"}>{toast.item}</p>
        )}

        {shown.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load common issues. {shown.message}</p>
            <Button variant="secondary" onClick={reload}>Retry</Button>
          </div>
        )}

        {shown.kind === "loading" && <LoadingTable />}

        {data && rows.length === 0 && (
          <div className={s.empty}>
            <p>{product ? `No common issues for ${product} ${periodLabel}.` : `No common issues ${periodLabel}.`}</p>
            {product && <Button variant="link" onClick={() => setParam("product", "")}>Clear filters</Button>}
          </div>
        )}

        {data && rows.length > 0 && (
          <div className={s.card}>
            <table className={`${s.table} ${c.table}`}>
              <caption className="sr-only">Common issues {periodLabel}, across all partners and Ecomdy's own customers. Most requests first.</caption>
              <Head />
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={c.hoverRow}>
                    <TopicCell topic={r.topic} product={r.product} />
                    <td className={c.num}>{r.requests}</td>
                    <td>{askedBy(r.partnersAsking)}</td>
                    <td><BotShare rate={r.botRate} /></td>
                    <td className={c.action}>
                      <Button variant="secondary" className={s.small} aria-label={`Write answer: ${r.topic}`}
                        onClick={() => setWriting({ topic: r.topic, issueType: r.issueType })}>
                        Write answer
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className={c.privacy}>Requests from partners and Ecomdy's own customers. Topics and counts only.</p>
      </section>

      {data && (
        <section className={`${s.panel} ${c.missed}`} aria-labelledby="missed-title">
          <div className={s.titleBlock}>
            <h2 id="missed-title">Questions the chatbot missed</h2>
            <p className={c.missedIntro}>Topics the chatbot couldn't answer {periodLabel}, across all partners.</p>
          </div>
          {missed.length === 0 ? (
            <div className={s.empty}>
              <p>Nothing missed {periodLabel}{product ? ` for ${product}` : ""}. The chatbot had an answer every time.</p>
            </div>
          ) : (
            <div className={s.card}>
              <table className={`${s.table} ${c.missedTable}`}>
                <caption className="sr-only">Questions the chatbot missed {periodLabel}. Most missed first.</caption>
                <thead>
                  <tr>
                    <th scope="col">Topic</th>
                    <th scope="col">Missed</th>
                    <th scope="col" className={c.action}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {missed.map((m) => (
                    <tr key={m.id} className={c.hoverRow}>
                      <TopicCell topic={m.topic} product={m.product} />
                      <td className={c.num}>{m.count} {m.count === 1 ? "time" : "times"}</td>
                      <td className={c.action}>
                        <Button variant="secondary" className={s.small} aria-label={`Write answer: ${m.topic}`}
                          onClick={() => setWriting({ topic: m.topic, issueType: m.issueType, missedId: m.id })}>
                          Write answer
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <AnswerModal
        open={writing !== null}
        kind="technical"
        start={writing ? { question: writing.topic, issueType: writing.issueType } : undefined}
        products={[]}
        onClose={() => setWriting(null)}
        onSave={async (values) => {
          // Saved with Ecomdy's scope = a technical answer every partner sees read-only. All products.
          await library.createAnswer(me, { ...values, productId: null, technical: true });
          if (writing?.missedId) { markAnswered(writing.missedId); changed(); }
          setWriting(null);
          setNotice("Technical answer added. Every partner sees it under Answer library → Technical answers.");
        }}
      />
    </main>
  );
}

function Head() {
  return (
    <thead>
      <tr>
        <th scope="col">Topic</th>
        <th scope="col">Requests</th>
        <th scope="col">Asked by</th>
        <th scope="col">Chatbot answered</th>
        <th scope="col" className={c.action}>Action</th>
      </tr>
    </thead>
  );
}

/** Topic title (15px semibold) + the product under it (13px grey). */
function TopicCell({ topic, product }: { topic: string; product: string }) {
  return (
    <td className={s.requestCell}>
      <span className={c.topic} title={topic}>{topic}</span>
      <span className={s.meta}>{product}</span>
    </td>
  );
}

/** "2 partners", or "Ecomdy customers" when no partner's customers asked (a number, never names). */
const askedBy = (n: number) => (n === 0 ? "Ecomdy customers" : `${n} ${n === 1 ? "partner" : "partners"}`);

/** "62%" + a small bar in the main colour. One colour for every value: no good/bad traffic lights. */
function BotShare({ rate }: { rate: number }) {
  const pct = Math.round(rate * 100);
  return (
    <span className={c.share}>
      <span className={c.shareValue}>{pct}%</span>
      <span className={c.track} aria-hidden="true"><span className={c.fill} style={{ width: `${pct}%` }} /></span>
    </span>
  );
}

function LoadingTable() {
  return (
    <div className={s.card}>
      <table className={`${s.table} ${c.table}`} aria-busy="true">
        <caption className="sr-only">Loading common issues…</caption>
        <Head />
        <tbody aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: 5 }, (_, j) => (
                <td key={j}><span className={s.bar} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr-only" role="status">Loading common issues…</span>
    </div>
  );
}
