import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import type { IssueType } from "@shared/types";
import { AnswerModal } from "../components/AnswerModal";
import { Dropdown } from "../components/Dropdown";
import { botLevel, botLevelLabel, isPeriod, loadCommonIssues, markAnswered, periods, type CommonIssuesData, type Period } from "../lib/commonIssues";
import { library } from "../lib/library";
import { me } from "../lib/me";
import { changed, useRequestsVersion } from "../lib/store";
import { usePresent } from "../lib/motion";
import s from "./Inbox.module.css";
import c from "./CommonIssues.module.css";

/**
 * A7c · Common issues (Ecomdy). Problems across ALL partners, without reading any private chat.
 * Privacy: topics and counts only. No customer words, emails, partner staff names or partner request ids;
 * "Partners asking" is a number, never names.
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

  return (
    <main className={s.inbox}>
      <header className={s.header}>
        <h1>Common issues</h1>
        <div className={s.filters}>
          <Dropdown label="Time" value={period} onChange={(v) => setParam("period", v === "week" ? "" : v)}
            options={periods.map((p) => ({ value: p.id, label: p.label }))} />
          {data && (
            <Dropdown label="Product" value={product} onChange={(v) => setParam("product", v)}
              options={[{ value: "", label: "All products" }, ...data.productNames.map((n) => ({ value: n, label: n }))]} />
          )}
        </div>
      </header>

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
                {rows.map((r) => {
                  const level = botLevel(r.botRate);
                  return (
                    <tr key={r.id}>
                      <td className={c.topic}>
                        {r.topic}
                        <span className={s.meta}>{r.product}</span>
                      </td>
                      <td className={c.num}>{r.requests}</td>
                      <td className={c.num}>{r.partnersAsking}</td>
                      <td><span className={`${c.level} ${c[level]}`}>{botLevelLabel[level]}</span></td>
                      <td className={c.action}>
                        <Button variant="secondary" onClick={() => setWriting({ topic: r.topic, issueType: r.issueType })}>
                          Write a technical answer
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <footer className={s.footer}>
              <span>Most requests first · Requests from partners and Ecomdy's own customers</span>
              <span>{rows.length} {rows.length === 1 ? "topic" : "topics"}</span>
            </footer>
          </div>
        )}

        {data && (
          <section className={c.missed} aria-labelledby="missed-title">
            <h2 id="missed-title" className={c.missedTitle}>Questions the chatbot missed</h2>
            <p className={c.missedIntro}>Topics the chatbot couldn't answer {periodLabel}, across all partners.</p>
            {missed.length === 0 ? (
              <p className={c.missedEmpty}>Nothing missed {periodLabel}{product ? ` for ${product}` : ""}. The chatbot had an answer every time.</p>
            ) : (
              <ul className={c.missedList}>
                {missed.map((m) => (
                  <li key={m.id} className={c.missedItem}>
                    <span className={c.missedTopic}>
                      {m.topic}
                      <span className={s.meta}>{m.product}</span>
                    </span>
                    <span className={c.missedCount}>{m.count} {m.count === 1 ? "time" : "times"}</span>
                    <Button variant="secondary" onClick={() => setWriting({ topic: m.topic, issueType: m.issueType, missedId: m.id })}>
                      Write a technical answer
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <p className={c.privacy}>
          <span aria-hidden="true">🔒 </span>Topics and counts only. No customer chats or emails from partners.
        </p>
      </section>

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
        <th scope="col">Partners asking</th>
        <th scope="col">Chatbot answered</th>
        <th scope="col"><span className="sr-only">Action</span></th>
      </tr>
    </thead>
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
