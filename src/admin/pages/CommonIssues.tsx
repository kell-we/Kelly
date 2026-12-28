import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import type { IssueType } from "@shared/types";
import { AnswerModal } from "../components/AnswerModal";
import { Dropdown } from "../components/Dropdown";
import { LockIcon } from "../components/ListCells";
import { StatCards, StatCardsLoading, statIcons } from "../components/StatCards";
import { isPeriod, loadCommonIssues, periods, type CommonIssuesData, type Period } from "../lib/commonIssues";
import { library } from "../lib/library";
import { basePath, me } from "../lib/me";
import { useRequestsVersion } from "../lib/store";
import { useEntrance, useSwapFade } from "../lib/motion";
import { useToast } from "../components/Toasts";
import s from "./Inbox.module.css";
import c from "./CommonIssues.module.css";

/**
 * A7c · Common issues (Ecomdy). Problems across ALL partners, without reading any private chat.
 * Privacy: topics and counts only. No customer words, emails, partner staff names or partner request ids;
 * "Asked by" is a number of partners, never names.
 * Layout (Bel, 10 Dec 2026): same as the other list pages (Escalated): title + subtitle, filter chips, 3 stat tiles,
 * then white card rows. "Chatbot answered" is a % with a small main-colour bar (no amber / red / green pills).
 * Action: "Write a technical answer": saved with Ecomdy's scope, so every partner sees it read-only under
 * Chatbot knowledge, type Technical answers ("From the dev team"). Partners keep writing their own chatbot answers.
 * Filters live in the address (?period=month&product=Top-up).
 */

/** `period`: which period the state belongs to. A new period never shows the old period's numbers. */
type State = { kind: "loading" } | { kind: "error"; message: string; period: Period } | { kind: "ready"; data: CommonIssuesData; period: Period };

/** What the modal is answering: a topic in the table. */
interface Writing { question: string; issueType: IssueType | null }

/**
 * One rule for every row: the chatbot answered 70% or more = "Covered"; under 70% = "Add to chatbot".
 * Judged on the same whole % the row shows, so a row that reads "70%" is always Covered.
 */
const COVERED_FROM_PCT = 70;
const pctOf = (rate: number) => Math.round(rate * 100);
const isCovered = (rate: number) => pctOf(rate) >= COVERED_FROM_PCT;

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : "Something went wrong. Try again.");

export function CommonIssues() {
  const [params, setParams] = useSearchParams();
  const period: Period = isPeriod(params.get("period")) ? (params.get("period") as Period) : "week";
  const [state, setState] = useState<State>({ kind: "loading" });
  const [writing, setWriting] = useState<Writing | null>(null);
  /** The toast after adding: "Added to Chatbot knowledge · View" (View opens the new answer). */
  const [notice, setNotice] = useState<{ answerId: string } | null>(null);
  // components/Toasts: 4s, pause on hover, × to close; "View" opens the new answer in Chatbot knowledge.
  useToast(notice, (n) => ({ kind: "ok", content: <>Added to Chatbot knowledge · <Link to={`${basePath()}/library?highlight=${n.answerId}`}>View</Link></> }));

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
  // Entrance on first load (lib/motion); later period / product changes only crossfade the list.
  const entrance = useEntrance(shown.kind !== "loading", { cards: 3 });
  const listFade = useSwapFade(params.toString());
  const data = shown.kind === "ready" ? shown.data : null;
  const product = data?.productNames.includes(params.get("product") ?? "") ? params.get("product")! : "";
  const rows = data ? data.issues.filter((r) => !product || r.product === product).sort((a, b) => b.requests - a.requests) : [];
  const periodLabel = periods.find((p) => p.id === period)!.label.toLowerCase();

  const total = rows.reduce((n, r) => n + r.requests, 0);
  // Overall share the chatbot answered: each topic weighted by its requests.
  const botShare = total ? Math.round((rows.reduce((n, r) => n + r.requests * r.botRate, 0) / total) * 100) : 0;

  return (
    <main className={`${s.inbox} ${s.listPage}`} {...entrance.attrs}>
      <header className={s.header}>
        <div className={`${s.titleBlock} enter-title`}>
          <h1>Common issues</h1>
          <p className={s.subtitle}>What customers struggle with across all partners. Topics and counts only.</p>
        </div>
        <div className={`${s.filters} enter-filters`}>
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
          className="enter-cards"
          cards={[
            { label: `Requests ${periodLabel}`, value: total, icon: statIcons.requests },
            { label: "Topics", value: rows.length, icon: statIcons.topics },
            { label: "Chatbot answered", value: `${botShare}%`, icon: statIcons.bot },
          ]}
        />
      )}

      <section className={s.panel} aria-label="Common issues">

        {shown.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load common issues. {shown.message}</p>
            <Button variant="secondary" onClick={reload}>Retry</Button>
          </div>
        )}

        {shown.kind === "loading" && <LoadingTable />}

        {data && rows.length === 0 && (
          <div className={`${s.empty} enter-list`}>
            <p>{product ? `No common issues for ${product} ${periodLabel}.` : `No common issues ${periodLabel}.`}</p>
            {product && <Button variant="link" onClick={() => setParam("product", "")}>Clear filters</Button>}
          </div>
        )}

        {data && rows.length > 0 && (
          <div className={`admin-table-card ${s.card}`}>
            <div className="admin-table-scroll">
            <table className={`admin-table ${s.table} ${c.table}`}>
              <caption className="sr-only">Common issues {periodLabel}, across all partners and Ecomdy's own customers. Most requests first.</caption>
              <Head />
              <tbody key={params.toString()} className={`enter-rows ${listFade}`}>
                {rows.map((r) => (
                  <tr key={r.id} className={`admin-table-hover ${c.hoverRow}`}>
                    <TopicCell topic={r.topic} product={r.product} />
                    <td className={c.num}>{r.requests}</td>
                    <td>{askedBy(r.partnersAsking)}</td>
                    <td><BotShare rate={r.botRate} /></td>
                    <td>
                      {!isCovered(r.botRate) ? (
                        <Button variant="secondary" className={c.addBtn} aria-label={`Add to chatbot: ${r.topic}`}
                          onClick={() => { setNotice(null); setWriting({ question: r.question, issueType: r.issueType }); }}>
                          Add to chatbot
                        </Button>
                      ) : (
                        <span className={c.covered} title={`The chatbot answers ${COVERED_FROM_PCT}% or more of these.`}>Covered</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        )}

        <p className="admin-table-note">
          Covered = the chatbot answers {COVERED_FROM_PCT}% or more. <LockIcon />Topics and counts only, from partners and Ecomdy's own customers.
        </p>
      </section>

      <AnswerModal
        open={writing !== null}
        kind="common"
        start={writing ? { question: writing.question, issueType: writing.issueType } : undefined}
        products={[]}
        onClose={() => setWriting(null)}
        onSave={async (values, saved) => {
          // Ecomdy's OWN Chatbot knowledge (not a technical answer): partners never see it. All products.
          const b = await library.createAnswer(me, { ...values, productId: null, fromCommonIssues: true });
          await saved();
          setWriting(null);
          setNotice({ answerId: b.id });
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
        <th scope="col">Action</th>
      </tr>
    </thead>
  );
}

/** Topic title (15px semibold) + the product under it (13px grey). */
function TopicCell({ topic, product }: { topic: string; product: string }) {
  return (
    <td className={s.requestCell}>
      <span className={c.topic}>{topic}</span>
      <span className={s.meta}>{product}</span>
    </td>
  );
}

/** "2 partners", or "Ecomdy customers" when no partner's customers asked (a number, never names). */
const askedBy = (n: number) => (n === 0 ? "Ecomdy customers" : `${n} ${n === 1 ? "partner" : "partners"}`);

/** "62%" + a small bar in the main colour. One colour for every value: no good/bad traffic lights. */
function BotShare({ rate }: { rate: number }) {
  const pct = pctOf(rate);
  return (
    <span className={c.share}>
      <span className={c.shareValue}>{pct}%</span>
      <span className={c.track} aria-hidden="true"><span className={c.fill} style={{ width: `${pct}%` }} /></span>
    </span>
  );
}

function LoadingTable() {
  return (
    <div className={`admin-table-card ${s.card}`}>
      <div className="admin-table-scroll">
      <table className={`admin-table ${s.table} ${c.table}`} aria-busy="true">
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
      </div>
      <span className="sr-only" role="status">Loading common issues…</span>
    </div>
  );
}
