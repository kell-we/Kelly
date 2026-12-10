import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import { api } from "@shared/api";
import type { BotAnswer, ID, IssueType, MostAskedItem, Product, SavedReply } from "@shared/types";
import { AnswerModal } from "../components/AnswerModal";
import { Dropdown } from "../components/Dropdown";
import { Modal } from "../components/Modal";
import { SavedReplyModal } from "../components/SavedReplyModal";
import { basePath, me } from "../lib/me";
import { isShownProduct } from "../lib/requests";
import { useRequestsVersion } from "../lib/store";
import {
  TECHNICAL_LABEL, canEditTechnical, isLibraryTab, isTechnical, issueLabel, library, libraryTabs, matchesProduct, matchesSearch,
  notUsedLately, productLabel, shortDate, unansweredThisWeek, withSampleAnswer, withSampleQuestion, type AnswerInput, type LibraryTabId,
} from "../lib/library";
import { usePresent, useTabIndicator } from "../lib/motion";
import s from "./Library.module.css";

/**
 * A5 · Answer library. The chatbot is only as good as its answers: this is where the team feeds it.
 * Tab, product and search live in the address (?tab=most-asked&product=…&q=…), so Back keeps them.
 *
 * Ecomdy Answer library (/admin/ecomdy/library): the same page with Ecomdy's data. Chatbot answers = Ecomdy's own
 * (its products + website). Technical answers are EDITABLE here (Ecomdy writes them; Common issues adds them too):
 * editing or turning one off changes what every partner sees. The missed-questions banner = Ecomdy's own customers.
 */

interface Loaded {
  answers: BotAnswer[];
  replies: SavedReply[];
  mostAsked: MostAskedItem[];
  /** All products, for names. */
  products: Product[];
  /** Products this team runs (filter and form options). */
  myProducts: Product[];
}

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Loaded };

/** What the answer form is doing: editing one, or adding one (maybe from a Most asked question). */
type AnswerForm =
  | { mode: "edit"; answer: BotAnswer }
  | { mode: "new"; start?: { question: string; productId: ID | null; issueType: IssueType | null }; fromMostAskedId?: ID };

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

async function load(): Promise<State> {
  try {
    const [answers, replies, mostAsked, products, partners] = await Promise.all([
      api.listBotAnswers(me),
      api.listSavedReplies(me),
      api.listMostAsked(me),
      api.listProducts(),
      api.listPartners(),
    ]);
    // Partner: the products it runs. Ecomdy: the products no partner runs (Ads Manager, Ecomdy Media…).
    const partnerProducts = new Set(partners.flatMap((p) => p.productIds));
    const viewer = me;
    const mine = viewer.side === "partner"
      ? partners.find((p) => p.id === viewer.partnerId)?.productIds ?? []
      : products.map((p) => p.id).filter((id) => !partnerProducts.has(id));
    const myProducts = products.filter((p) => mine.includes(p.id) && isShownProduct(p));
    return {
      kind: "ready",
      data: { answers: answers.map(withSampleAnswer), replies, mostAsked: mostAsked.map(withSampleQuestion), products, myProducts },
    };
  } catch (e) {
    return { kind: "error", message: errorText(e) };
  }
}

export function Library() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [params, setParams] = useSearchParams();
  // ?review=1 (from the Overview) opens the missed-questions list straight away.
  const [reviewOpen, setReviewOpen] = useState(() => params.get("review") === "1");
  const [answerForm, setAnswerForm] = useState<AnswerForm | null>(null);
  const [replyForm, setReplyForm] = useState<{ reply: SavedReply | null } | null>(null);
  const [viewing, setViewing] = useState<BotAnswer | null>(null);
  const [toggling, setToggling] = useState<ID | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const toast = usePresent(notice); // fades out for 150ms after it's cleared
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const tabParam = params.get("tab");
  const tab: LibraryTabId = isLibraryTab(tabParam) ? tabParam : "chatbot";
  // Sliding underline (counts change tab widths, so re-measure when the data changes).
  const tabsRef = useTabIndicator(tab, state);
  const query = params.get("q") ?? "";

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    load().then(setState);
  }, []);

  // Load, and re-read quietly after any save (here or "Add to chatbot answers" in Request detail).
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    load().then((next) => {
      if (live) setState((prev) => (next.kind === "error" && prev.kind === "ready" ? prev : next));
    });
    return () => { live = false; };
  }, [version]);

  function setParam(key: "tab" | "product" | "q", value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
    if (key === "tab") setNotice(null);
  }

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = libraryTabs[(index + step + libraryTabs.length) % libraryTabs.length];
    setParam("tab", next.id);
    tabRefs.current[next.id]?.focus();
  }

  // ---------- Saving ----------
  async function saveAnswer(values: AnswerInput) {
    if (!answerForm) return;
    if (answerForm.mode === "edit") {
      await library.updateAnswer(me, answerForm.answer.id, values);
      setNotice({
        kind: "ok",
        text: isTechnical(answerForm.answer)
          ? values.active ? "Technical answer saved. Partners see the new version." : "Technical answer saved and turned off. Partners don't see it any more."
          : values.active ? "Answer saved. The chatbot uses it from now on." : "Answer saved and turned off. The chatbot won't use it.",
      });
    } else {
      await library.createAnswer(me, { ...values, fromMostAskedId: answerForm.fromMostAskedId });
      setNotice({ kind: "ok", text: "Answer added. The chatbot can use it from now on." });
      if (tab !== "most-asked") setParam("tab", "chatbot");
    }
    setAnswerForm(null);
  }

  async function toggle(b: BotAnswer) {
    setToggling(b.id);
    setNotice(null);
    try {
      await library.setActive(me, b.id, !b.active);
      setNotice({
        kind: "ok",
        text: isTechnical(b)
          ? b.active ? `Turned off: “${b.question}”. Partners don't see it any more.` : `Turned on: “${b.question}”. Partners see it again.`
          : b.active ? `Turned off: “${b.question}”. The chatbot won't use it.` : `Turned on: “${b.question}”.`,
      });
    } catch (e) {
      setNotice({ kind: "error", text: errorText(e) });
    } finally {
      setToggling(null);
    }
  }

  async function saveReply(values: Pick<SavedReply, "title" | "body" | "issueType">) {
    if (!replyForm) return;
    if (replyForm.reply) await library.updateReply(me, replyForm.reply.id, values);
    else await library.createReply(me, values);
    setNotice({ kind: "ok", text: `Saved reply ${replyForm.reply ? "updated" : "added"}. Type / in a reply to use it.` });
    setReplyForm(null);
  }

  function writeAnswerFor(m: MostAskedItem) {
    setNotice(null);
    setAnswerForm({ mode: "new", start: { question: m.question, productId: m.productId, issueType: m.issueType }, fromMostAskedId: m.id });
  }

  // ---------- Derived ----------
  const data = state.kind === "ready" ? state.data : null;
  const currentTab = libraryTabs.find((t) => t.id === tab)!;
  const productParam = params.get("product") ?? "";
  const productId = data?.myProducts.some((p) => p.id === productParam) ? productParam : "";
  const product = currentTab.hasProduct ? productId : "";
  const now = new Date();

  const own = data ? data.answers.filter((b) => !isTechnical(b)) : [];
  const technical = data ? data.answers.filter((b) => isTechnical(b)) : [];
  const editTechnical = canEditTechnical(me);
  const isEcomdy = me.side === "ecomdy";
  const byUse = (a: BotAnswer, b: BotAnswer) => Number(b.active) - Number(a.active) || b.timesUsed - a.timesUsed;
  const answerMatch = (b: BotAnswer, p: string) => matchesProduct(b.productId, p) && matchesSearch(query, b.question, b.answer, ...b.alsoMatches);
  const lists = {
    chatbot: own.filter((b) => answerMatch(b, productId)).sort(byUse),
    technical: technical.filter((b) => answerMatch(b, productId)).sort(byUse),
    saved: data ? data.replies.filter((r) => matchesSearch(query, r.title, r.body)).sort((a, b) => a.title.localeCompare(b.title)) : [],
    "most-asked": data ? data.mostAsked.filter((m) => (!productId || m.productId === productId) && matchesSearch(query, m.question)) : [],
  };
  const gaps = data ? unansweredThisWeek(data.mostAsked) : [];
  const filtersOn = Boolean(query || product);

  return (
    <main className={s.page}>
      <header className={s.header}>
        <div>
          <h1>Answer library</h1>
          <p className={s.lead}>
            {isEcomdy
              ? "The chatbot is only as good as its answers. Add what Ecomdy's customers keep asking."
              : "The chatbot is only as good as its answers. Add what your customers keep asking."}
          </p>
        </div>
        <Button onClick={() => { setNotice(null); setAnswerForm({ mode: "new" }); }} disabled={!data}>New answer</Button>
      </header>

      {data && <GapsBanner gaps={gaps} products={data.products} open={reviewOpen} onToggle={() => setReviewOpen((o) => !o)} onWrite={writeAnswerFor} />}

      {/* Pill search + white product chip, like the other list pages (no labels above them). */}
      <div className={s.toolbar}>
        <div className={s.searchWrap}>
          <svg className={s.searchIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
          </svg>
          <input id="library-search" type="search" className={s.search} value={query}
            aria-label={tab === "saved" ? "Search saved replies" : "Search answers"}
            placeholder={tab === "saved" ? "Search titles and reply text" : "Search questions and answers"}
            onChange={(e) => setParam("q", e.target.value || null)} />
        </div>
        {data && currentTab.hasProduct && (
          <Dropdown chip label="Product" value={productId} onChange={(v) => setParam("product", v || null)}
            options={[{ value: "", label: "All products" }, ...data.myProducts.map((p) => ({ value: p.id, label: p.name }))]} />
        )}
      </div>

      <div ref={tabsRef} className={`${s.tabs} motion-tabs`} role="tablist" aria-label="Answer library">
        {libraryTabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { tabRefs.current[t.id] = el; }}
            type="button"
            role="tab"
            id={`library-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="library-panel"
            tabIndex={tab === t.id ? 0 : -1}
            className={s.tab}
            onClick={() => setParam("tab", t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {t.label}
            {data && <span className={s.count}>{lists[t.id].length}</span>}
          </button>
        ))}
      </div>

      {/* key: the content fades in when the tab changes. */}
      <section key={tab} id="library-panel" role="tabpanel" aria-labelledby={`library-tab-${tab}`} className={`${s.panel} motion-fade`}>
        {tab === "saved" && data && (
          <div className={s.panelBar}>
            <p className={s.panelNote}>Only your team sees these. Type / in a reply to insert one.</p>
            <Button variant="secondary" className={s.small} onClick={() => { setNotice(null); setReplyForm({ reply: null }); }}>New saved reply</Button>
          </div>
        )}
        {tab === "technical" && data && (
          <p className={s.panelNote}>
            {editTechnical
              ? "Product facts every partner sees read-only, labelled “From the dev team”. Turn one off and partners stop seeing it."
              : "Facts from the dev team that the chatbot uses. You can read them, not change them."}
          </p>
        )}
        {tab === "most-asked" && data && (
          <p className={s.panelNote}>Your customers' top questions this month, and whether the chatbot answers them.</p>
        )}

        {toast.item && (
          <p key={toast.item.text}
            className={`${toast.item.kind === "ok" ? s.noticeOk : s.noticeError} ${toast.leaving ? "motion-leave" : "motion-toast"}`}
            role={toast.leaving ? undefined : toast.item.kind === "ok" ? "status" : "alert"}>
            {toast.item.kind === "error" && "⚠ "}{toast.item.text}
          </p>
        )}

        {state.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load the answer library. {state.message}</p>
            <Button variant="secondary" onClick={reload}>Try again</Button>
          </div>
        )}

        {state.kind === "loading" && <LoadingTable />}

        {data && lists[tab].length === 0 && (
          <div className={s.empty}>
            <p>{filtersOn ? "Nothing matches your search." : tab === "technical" && editTechnical ? "No technical answers yet. Write one from Common issues." : currentTab.empty}</p>
            {filtersOn && (
              <Button variant="link" onClick={() => { const n = new URLSearchParams(params); n.delete("q"); n.delete("product"); setParams(n, { replace: true }); }}>
                Clear search
              </Button>
            )}
          </div>
        )}

        {data && lists[tab].length > 0 && (
          <div className={s.card}>
            {tab === "chatbot" && (
              <Table head={["Question", "Answer", "Product", "Used", "Updated", "Chatbot", OPEN_HEAD]} widths={WIDTHS_SWITCH} caption="Chatbot answers. Click a row or press Enter to edit it.">
                {lists.chatbot.map((b) => (
                  <tr key={b.id} {...rowProps(() => setAnswerForm({ mode: "edit", answer: b }), !b.active)}>
                    <td>
                      <button type="button" id={`q-${b.id}`} tabIndex={-1} className={s.rowTitle} onClick={() => setAnswerForm({ mode: "edit", answer: b })}>{b.question}</button>
                      {/* No "Off" tag: the Chatbot switch shows it, and the row turns grey. */}
                      <Tags>
                        {b.active && notUsedLately(b, now) && <span className={s.tag} title="Not used lately">Not used lately</span>}
                        {b.fromConversationId && <Link to={`${basePath()}/requests/${b.fromConversationId}`} className={s.tagLink} title={`From request #${b.fromConversationId}`}>From request #{b.fromConversationId}</Link>}
                      </Tags>
                    </td>
                    <td><span className={s.preview} title={b.answer}>{b.answer}</span></td>
                    <td>{productLabel(data.products, b.productId)}</td>
                    <td>{b.timesUsed}×</td>
                    <td className={s.muted}>{shortDate(b.updatedAt)}</td>
                    <td className={s.switchCell}>
                      <RowSwitch label="Chatbot uses this answer" describedBy={`q-${b.id}`} checked={b.active} saving={toggling === b.id} onChange={() => toggle(b)} />
                    </td>
                    <Chevron />
                  </tr>
                ))}
              </Table>
            )}

            {tab === "technical" && (
              <Table
                head={editTechnical ? ["Question", "Answer", "Product", "Used", "Updated", "Partners", OPEN_HEAD] : ["Question", "Answer", "Product", "Used", "Updated"]}
                widths={editTechnical ? WIDTHS_SWITCH : ["32%", "36%", "12%", "9%", "11%"]}
                caption={editTechnical ? "Technical answers. Partners see them read only. Click a row or press Enter to edit it." : "Technical answers from the dev team. Read only."}
              >
                {lists.technical.map((b) => {
                  // Ecomdy edits its technical answers; partners only view them.
                  const open = () => (editTechnical ? setAnswerForm({ mode: "edit", answer: b }) : setViewing(b));
                  return (
                    // Partners: read only, so no hover, no toggle, no "›" (the question still opens the details).
                    <tr key={b.id} {...(editTechnical ? rowProps(open, !b.active) : { className: !b.active ? s.offRow : undefined })}>
                      <td>
                        <button type="button" id={`q-${b.id}`} tabIndex={editTechnical ? -1 : undefined} className={s.rowTitle} onClick={open}>{b.question}</button>
                        <Tags>
                          <span className={s.tag}>{TECHNICAL_LABEL}</span>
                          {/* Ecomdy has the switch, so no "Off" tag there. */}
                          {!b.active && !editTechnical && <span className={s.tag}>Off · partners don't see it</span>}
                          {b.active && notUsedLately(b, now) && <span className={s.tag} title="Not used lately">Not used lately</span>}
                        </Tags>
                      </td>
                      <td><span className={s.preview} title={b.answer}>{b.answer}</span></td>
                      <td>{productLabel(data.products, b.productId)}</td>
                      <td>{b.timesUsed}×</td>
                      <td className={s.muted}>{shortDate(b.updatedAt)}</td>
                      {editTechnical && (
                        <td className={s.switchCell}>
                          <RowSwitch label="Partners see this answer" describedBy={`q-${b.id}`} checked={b.active} saving={toggling === b.id} onChange={() => toggle(b)} />
                        </td>
                      )}
                      {editTechnical && <Chevron />}
                    </tr>
                  );
                })}
              </Table>
            )}

            {tab === "saved" && (
              <Table head={["Title", "Reply text", "Topic", "Updated", OPEN_HEAD]} widths={["auto", "46%", "13%", "12%", "max(3%, 40px)"]} caption="Saved replies. Click a row or press Enter to edit it.">
                {lists.saved.map((r) => (
                  <tr key={r.id} {...rowProps(() => setReplyForm({ reply: r }), false)}>
                    <td><button type="button" tabIndex={-1} className={s.rowTitle} onClick={() => setReplyForm({ reply: r })}>{r.title}</button></td>
                    <td><span className={s.preview} title={r.body}>{r.body}</span></td>
                    <td>{r.issueType ? issueLabel[r.issueType] : "Any topic"}</td>
                    <td className={s.muted}>{shortDate(r.updatedAt)}</td>
                    <Chevron />
                  </tr>
                ))}
              </Table>
            )}

            {tab === "most-asked" && (
              <Table head={["Question", "Product", "Asked this month", "Chatbot answers", ""]} widths={["38%", "16%", "14%", "16%", "16%"]} caption="Most asked questions this month.">
                {lists["most-asked"].map((m) => (
                  <tr key={m.id} className={s.hoverRow}>
                    <td className={s.strong}>{m.question}</td>
                    <td>{productLabel(data.products, m.productId)}</td>
                    <td>{m.timesAsked}×</td>
                    <td>
                      {m.botAnswerId
                        ? <span className={s.yes}>✓<span className="sr-only"> Yes</span></span>
                        : <span className={s.no}>✕<span className="sr-only"> No answer yet</span></span>}
                    </td>
                    <td className={s.actionCell}>
                      {!m.botAnswerId && (
                        <Button variant="secondary" className={s.small} onClick={() => writeAnswerFor(m)}>Write an answer</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </div>
        )}
      </section>

      {data && (
        <>
          <AnswerModal
            open={answerForm !== null}
            answer={answerForm?.mode === "edit" ? answerForm.answer : null}
            kind={answerForm?.mode === "edit" && isTechnical(answerForm.answer) ? "technical" : "chatbot"}
            start={answerForm?.mode === "new" ? answerForm.start : undefined}
            products={data.myProducts}
            onClose={() => setAnswerForm(null)}
            onSave={saveAnswer}
          />
          <SavedReplyModal open={replyForm !== null} reply={replyForm?.reply} onClose={() => setReplyForm(null)} onSave={saveReply} />
          <Modal
            open={viewing !== null}
            title="Technical answer"
            onClose={() => setViewing(null)}
            actions={<Button variant="secondary" onClick={() => setViewing(null)}>Close</Button>}
          >
            {viewing && (
              <div className={s.view}>
                <span className={s.tag}>{TECHNICAL_LABEL}</span>
                <span className="admin-label">Customer asks</span>
                <p>{viewing.question}</p>
                {viewing.alsoMatches.length > 0 && <p className={s.muted}>Also: {viewing.alsoMatches.join(", ")}</p>}
                <span className="admin-label">Chatbot answers</span>
                <p className={s.quote}>{viewing.answer}</p>
                <p className={s.muted}>Used {viewing.timesUsed}× · Updated {shortDate(viewing.updatedAt)}. Only the dev team can change it.</p>
              </div>
            )}
          </Modal>
        </>
      )}
    </main>
  );
}

/** Rows open on click, but buttons and links inside them do their own thing. */
function clickRow(e: MouseEvent<HTMLTableRowElement>, open: () => void) {
  if ((e.target as HTMLElement).closest("a, button")) return;
  open();
}

/**
 * A clickable row: hover, click, and one tab stop per row that Enter opens.
 * (The title button inside is out of the tab order so keyboard users don't stop twice.)
 */
function rowProps(open: () => void, off: boolean) {
  return {
    className: [s.row, off && s.offRow].filter(Boolean).join(" "),
    tabIndex: 0,
    onClick: (e: MouseEvent<HTMLTableRowElement>) => clickRow(e, open),
    onKeyDown: (e: KeyboardEvent<HTMLTableRowElement>) => {
      if (e.key === "Enter" && e.target === e.currentTarget) { e.preventDefault(); open(); }
    },
  };
}

const OPEN_HEAD = <span className="sr-only">Open</span>;
// The last column (›) is at least 40px, so the arrow fits inside its row at 1024 wide too.
// The first column takes what is left (about 32%: room for its "From request #…" pill at 1024), so the widths never add up to more than the table.
const WIDTHS_SWITCH = ["auto", "26%", "12%", "7%", "11%", "9%", "max(3%, 40px)"];

/** Small on/off switch for a row: On = main colour, Off = grey. */
function RowSwitch({ label, describedBy, checked, saving, onChange }: {
  label: string; describedBy: string; checked: boolean; saving: boolean; onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      aria-busy={saving || undefined}
      disabled={saving}
      className={s.switch}
      onClick={onChange}
    >
      <span className={s.knob} aria-hidden="true" />
    </button>
  );
}

function Chevron() {
  return <td className={s.chevron} aria-hidden="true">›</td>;
}

function GapsBanner({ gaps, products, open, onToggle, onWrite }: {
  gaps: MostAskedItem[]; products: Product[]; open: boolean; onToggle: () => void; onWrite: (m: MostAskedItem) => void;
}) {
  if (gaps.length === 0) {
    return (
      <section className={s.banner} role="note">
        <div className={s.bannerRow}><ChatIcon /><strong className={s.bannerText}>The chatbot answered every question this week.</strong></div>
      </section>
    );
  }
  return (
    <section className={s.banner} aria-labelledby="gaps-title">
      <div className={s.bannerRow}>
        <ChatIcon />
        <p id="gaps-title" className={s.bannerText}>
          <strong className={s.bannerCount}>{gaps.length} {gaps.length === 1 ? "question" : "questions"}</strong> the chatbot couldn't answer this week
        </p>
        <Button variant="secondary" className={s.small} aria-expanded={open} aria-controls="gaps-list" onClick={onToggle}>
          {open ? "Hide" : "Review"}
        </Button>
      </div>
      {open && (
        <ul id="gaps-list" className={s.gaps}>
          {gaps.map((m) => (
            <li key={m.id} className={s.gap}>
              <span>
                <span className={s.strong}>{m.question}</span>
                <span className={s.muted}> · {productLabel(products, m.productId)} · asked {m.timesThisWeek}× this week</span>
              </span>
              <Button variant="secondary" className={s.small} onClick={() => onWrite(m)}>Write an answer</Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ChatIcon() {
  return (
    <svg className={s.bannerIcon} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
    </svg>
  );
}

function Tags({ children }: { children: ReactNode }) {
  return <span className={s.tags}>{children}</span>;
}

function Table({ head, widths, caption, children }: { head: ReactNode[]; widths: string[]; caption: string; children: ReactNode }) {
  return (
    <table className={s.table}>
      <caption className="sr-only">{caption}</caption>
      <colgroup>{widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
      <thead>
        <tr>{head.map((h, i) => <th key={i} scope="col">{h || <span className="sr-only">Actions</span>}</th>)}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function LoadingTable() {
  return (
    <div className={s.card}>
      <table className={s.table} aria-busy="true">
        <caption className="sr-only">Loading the answer library…</caption>
        <tbody aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: 5 }, (_, j) => <td key={j}><span className={s.bar} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr-only" role="status">Loading the answer library…</span>
    </div>
  );
}
