import { useCallback, useEffect, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@shared/components";
import { api } from "../lib/adminApi";
import type { BotAnswer, Conversation, ID, IssueType, MostAskedItem, Product, SavedReply } from "@shared/types";
import { AnswerModal } from "../components/AnswerModal";
import { ChatbotSettingsCards, useChatbotSettingsForm } from "../components/ChatbotSettings";
import { Dropdown } from "../components/Dropdown";
import { Modal } from "../components/Modal";
import { NotUsedTag } from "../components/NotUsedTag";
import { SavedReplyModal } from "../components/SavedReplyModal";
import { basePath, me } from "../lib/me";
import { isShownProduct } from "../lib/requests";
import { useRequestsVersion } from "../lib/store";
import { setUnsaved } from "../lib/settings";
import {
  TECHNICAL_LABEL, canEditTechnical, categoryOf, isFromCommonIssues, categoryTabs, chatbotStats, isCategoryTab, isLibraryTab, isTechnical, issueLabel, library, libraryTabs,
  matchesProduct, matchesSearch, notUsedThisWeek, productLabel, shortDate, withExtraAnswers, withSampleAnswer, withSampleQuestion,
  type AnswerInput, type CategoryTab, type LibraryTabId,
} from "../lib/library";
import { useEntrance, usePresent, useSwapFade, useTabIndicator } from "../lib/motion";
import { useSession } from "../lib/session";
import {
  FALLBACK_RULE_ID, hoursLabel, linkedCount, listRules, matchedThisWeek, previewMatch, scopeOfViewer, urgencyLabel, urgencyRules,
  type RuleInput, type Urgency, type UrgencyRule,
} from "../lib/urgencyRules";
import { RuleModal } from "../components/RuleModal";
import { RulesBoard, TestMessage, movedLine } from "../components/RulesBoard";
import type { Category } from "../lib/library";
import s from "./Library.module.css";

/**
 * A5 · Chatbot knowledge. The chatbot is only as good as its answers: this is where the team feeds it.
 * Layout (Bel, 15 Dec: fewer layers): header (title, subtitle, chatbot stats; one primary button on the right) →
 * underline page tabs (Answers | Urgency rules 🔒) → one filter row (category chips with counts on the left;
 * search, product and Type on the right) → one bordered table. Both page tabs share the header and the filter row.
 * Type (Chatbot answers, Technical answers, Saved replies, Most asked): each type keeps its own table.
 * Category, type, product and search live in the address (?cat=balance&tab=most-asked&product=…&q=…), so Back keeps them.
 *
 * Two views (?view=rules): Answers (what the bot tells customers) and Urgency rules (internal: how the bot sets
 * each request's urgency and reply time; lib/urgencyRules). Both use the same category tabs. Each side sees only
 * its own rules. Admins add, edit and delete rules; Agents can read them.
 *
 * Ecomdy's Chatbot knowledge (/admin/ecomdy/library): the same page with Ecomdy's data. Chatbot answers = Ecomdy's own
 * (its products + website). Technical answers are EDITABLE here (Ecomdy writes them; Common issues adds them too):
 * editing or turning one off changes what every partner sees.
 */

type View = "answers" | "rules" | "settings";
/** The page tabs, in order (?view=rules / ?view=settings; Answers has no param). */
const VIEWS: View[] = ["answers", "rules", "settings"];

interface Loaded {
  answers: BotAnswer[];
  replies: SavedReply[];
  mostAsked: MostAskedItem[];
  /** All products, for names. */
  products: Product[];
  /** Products this team runs (filter and form options). */
  myProducts: Product[];
  /** This side's requests, to say how many use a rule before it's deleted. */
  conversations: Conversation[];
}

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; data: Loaded };

/** What the answer form is doing: editing one, or adding one (maybe from a Most asked question). */
type AnswerForm =
  | { mode: "edit"; answer: BotAnswer }
  | { mode: "new"; start?: { question: string; productId: ID | null; issueType: IssueType | null }; fromMostAskedId?: ID };

const errorText = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

async function load(): Promise<State> {
  try {
    const [answers, replies, mostAsked, products, partners, conversations] = await Promise.all([
      api.listBotAnswers(me),
      api.listSavedReplies(me),
      api.listMostAsked(me),
      api.listProducts(),
      api.listPartners(),
      api.listConversations(me),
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
      data: { answers: withExtraAnswers(viewer, answers).map(withSampleAnswer), replies, mostAsked: mostAsked.map(withSampleQuestion), products, myProducts, conversations },
    };
  } catch (e) {
    return { kind: "error", message: errorText(e) };
  }
}

export function Library() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [params, setParams] = useSearchParams();
  // Entrance on first load (lib/motion); later view / type / filter / search changes only crossfade the list.
  const entrance = useEntrance(state.kind !== "loading", { tabs: true });
  const listFade = useSwapFade(params.toString());
  const [answerForm, setAnswerForm] = useState<AnswerForm | null>(null);
  const [replyForm, setReplyForm] = useState<{ reply: SavedReply | null } | null>(null);
  const [viewing, setViewing] = useState<BotAnswer | null>(null);
  const [ruleForm, setRuleForm] = useState<{ rule: UrgencyRule | null; urgency?: Urgency } | null>(null);
  // Test a message: what's typed, and what was last tested (Enter or Test). The match is worked out on every
  // render, so the result stays right after a rule is edited, moved or deleted.
  const [testInput, setTestInput] = useState("");
  const [tested, setTested] = useState("");
  // Goes up on each Test, so the result line fades in again.
  const [previewNo, setPreviewNo] = useState(0);
  // The matched card's border, for 3 seconds after Test (`at` restarts the timer on a repeat Test).
  const [flash, setFlash] = useState<{ id: ID; at: number } | null>(null);
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 3000);
    return () => window.clearTimeout(t);
  }, [flash]);
  const [deleting, setDeleting] = useState<UrgencyRule | null>(null);
  const session = useSession();
  const isAdmin = session?.role === "admin";
  // Chatbot settings: kept here so leaving the tab can ask first. Unsaved changes also make the sidebar
  // links ask (lib/settings → the layout's "Discard your changes?").
  const botForm = useChatbotSettingsForm(me);
  const [pendingView, setPendingView] = useState<View | null>(null);
  useEffect(() => { setUnsaved(botForm.changed, "chatbot"); }, [botForm.changed]);
  useEffect(() => () => setUnsaved(false), []);
  function showView(v: View) {
    setNotice(null);
    setParam("view", v === "answers" ? null : v);
  }
  /** Another tab: ask first when Chatbot settings has unsaved changes. */
  function goView(v: View) {
    if (v === view) return;
    if (view === "settings" && botForm.changed) { setPendingView(v); return; }
    showView(v);
  }
  const [toggling, setToggling] = useState<ID | null>(null);
  // `undo`: the toast shows an "Undo" button (after moving a rule).
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string; undo?: () => void } | null>(null);
  const toast = usePresent(notice); // fades out for 150ms after it's cleared

  const tabParam = params.get("tab");
  const tab: LibraryTabId = isLibraryTab(tabParam) ? tabParam : "chatbot"; // the Type dropdown
  const viewParam = params.get("view");
  const view: View = viewParam === "rules" || viewParam === "settings" ? viewParam : "answers";
  const catParam = params.get("cat");
  const cat: CategoryTab = isCategoryTab(catParam) ? catParam : "all"; // the category tabs
  // Sliding underline under the page tab (Answers | Urgency rules).
  const tabsRef = useTabIndicator(view, state);
  const query = params.get("q") ?? "";
  // ?highlight=<answer id> (Common issues → "View"): that answer's row gets the main-colour tint for 3 seconds.
  const highlightParam = params.get("highlight");
  const [highlight, setHighlight] = useState<ID | null>(null);

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    load().then(setState);
  }, []);

  // Take the highlight from the link once (then drop it from the address, so a refresh doesn't flash again).
  useEffect(() => {
    if (!highlightParam) return;
    setHighlight(highlightParam);
    const next = new URLSearchParams(params);
    next.delete("highlight");
    setParams(next, { replace: true });
  }, [highlightParam]); // eslint-disable-line react-hooks/exhaustive-deps
  const highlightReady = highlight !== null && state.kind === "ready";
  useEffect(() => {
    if (!highlightReady) return;
    document.getElementById(`q-${highlight}`)?.closest("tr")?.scrollIntoView({ block: "center" });
    const t = window.setTimeout(() => setHighlight(null), 3000);
    return () => window.clearTimeout(t);
  }, [highlightReady, highlight]);

  // Load, and re-read quietly after any save (here or "Add to chatbot answers" in Request detail).
  const version = useRequestsVersion();
  useEffect(() => {
    let live = true;
    load().then((next) => {
      if (live) setState((prev) => (next.kind === "error" && prev.kind === "ready" ? prev : next));
    });
    return () => { live = false; };
  }, [version]);

  function setParam(key: "view" | "tab" | "cat" | "product" | "q", value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
    if (key === "tab") setNotice(null);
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
  const byUse = (a: BotAnswer, b: BotAnswer) => Number(b.active) - Number(a.active) || b.timesUsed - a.timesUsed;
  const answerMatch = (b: BotAnswer, p: string) => matchesProduct(b.productId, p) && matchesSearch(query, b.question, b.answer, ...b.alsoMatches);
  // Category of each item (sample data map, else guessed from its topic: lib/library).
  const answerCat = (b: BotAnswer) => categoryOf(b.id, b.issueType, b.question, ...b.alsoMatches);
  const replyCat = (r: SavedReply) => categoryOf(r.id, r.issueType, r.title, r.body);
  const askedCat = (m: MostAskedItem) => categoryOf(m.id, m.issueType, m.question);
  const inCat = (c: string, want: CategoryTab) => want === "all" || c === want;
  // Every type's list for one category (product + search applied).
  const listsFor = (want: CategoryTab) => ({
    chatbot: own.filter((b) => answerMatch(b, productId) && inCat(answerCat(b), want)).sort(byUse),
    technical: technical.filter((b) => answerMatch(b, productId) && inCat(answerCat(b), want)).sort(byUse),
    saved: data ? data.replies.filter((r) => matchesSearch(query, r.title, r.body) && inCat(replyCat(r), want)).sort((a, b) => a.title.localeCompare(b.title)) : [],
    "most-asked": data ? data.mostAsked.filter((m) => (!productId || m.productId === productId) && matchesSearch(query, m.question) && inCat(askedCat(m), want)) : [],
  });
  const lists = listsFor(cat);
  // Urgency rules: this side's own, with the category tab and search applied.
  const scope = scopeOfViewer(me);
  const rulesFor = (want: CategoryTab) => listRules(scope).filter((r) => inCat(r.category, want) && matchesSearch(query, r.text));
  const rules = rulesFor(cat);
  const preview = tested ? previewMatch(scope, tested) : null;
  // "Anything else" now: requests of a deleted rule use it (its urgency can be moved, so never a fixed "Normal · 4h").
  const fallback = listRules(scope).find((r) => r.id === FALLBACK_RULE_ID) ?? null;

  function moveRule(r: UrgencyRule, to: Urgency) {
    try {
      const from = r.urgency;
      urgencyRules.move(scope, r.id, to);
      setNotice({
        kind: "ok",
        text: movedLine(to),
        undo: () => {
          try { urgencyRules.move(scope, r.id, from); setNotice(null); }
          catch (e) { setNotice({ kind: "error", text: errorText(e) }); }
        },
      });
    } catch (e) {
      setNotice({ kind: "error", text: errorText(e) });
    }
  }
  // Tab counts: this type (or the rules), per category.
  const catCount = (want: CategoryTab) => (view === "rules" ? rulesFor(want).length : listsFor(want)[tab].length);
  const catLabel = categoryTabs.find((c) => c.id === cat)!.label;
  const filtersOn = Boolean(query || product || cat !== "all");

  return (
    <main className={s.page} {...entrance.attrs}>
      <header className={s.header}>
        <div className="enter-title">
          <h1>Chatbot knowledge</h1>
          <p className={s.lead}>The chatbot is only as good as its answers.</p>
          <BotStats />
        </div>
        {/* One primary button: New answer, or Add rule on the rules (admins only: Agents can't change rules).
            On Chatbot settings it's Save changes, at the right of the tabs row (admins only). */}
        {view === "settings" ? null : view === "answers" ? (
          <Button className="enter-filters" onClick={() => { setNotice(null); setAnswerForm({ mode: "new" }); }} disabled={!data}>New answer</Button>
        ) : isAdmin ? (
          <Button className="enter-filters" onClick={() => { setNotice(null); setRuleForm({ rule: null }); }}>Add rule</Button>
        ) : null}
      </header>

      {/* Answers | Urgency rules 🔒 | Chatbot settings: plain underline tabs (the lock: customers never see the rules). */}
      <div ref={tabsRef} className={`${s.tabs} motion-tabs enter-tabs`} role="tablist" aria-label="Chatbot knowledge">
        {VIEWS.map((v, i) => (
          <button key={v} type="button" role="tab" id={`library-view-${v}`} aria-selected={view === v} aria-controls="library-panel"
            tabIndex={view === v ? 0 : -1} className={s.tab}
            onClick={() => goView(v)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const next = VIEWS[(i + (e.key === "ArrowRight" ? 1 : -1) + VIEWS.length) % VIEWS.length];
              goView(next);
              document.getElementById(`library-view-${next}`)?.focus();
            }}>
            {v === "answers" ? "Answers"
              : v === "rules" ? <><LockIcon />Urgency rules<span className="sr-only"> (internal: customers never see these)</span></>
              : "Chatbot settings"}
          </button>
        ))}
      </div>

      {/* One filter row: category chips (with counts) on the left; search, product and type on the right. Not on Chatbot settings. */}
      {view !== "settings" && <div className={`${s.filters} enter-tabs`}>
        <div className={s.chips} role="group" aria-label="Category">
          {categoryTabs.map((c) => (
            <button key={c.id} type="button" className={s.chip} aria-pressed={cat === c.id}
              onClick={() => setParam("cat", c.id === "all" ? null : c.id)}>
              {c.label}
              {data && <span className={s.chipCount}>{catCount(c.id)}</span>}
            </button>
          ))}
        </div>
        <div className={s.toolbar}>
          <div className={s.searchWrap}>
            <svg className={s.searchIcon} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <input id="library-search" type="search" className={s.search} value={query}
              aria-label={view === "rules" ? "Search rules" : tab === "saved" ? "Search saved replies" : "Search answers"}
              placeholder={view === "rules" ? "Search rules" : tab === "saved" ? "Search replies" : "Search answers"}
              onChange={(e) => setParam("q", e.target.value || null)} />
          </div>
          {view === "answers" && data && currentTab.hasProduct && (
            <Dropdown chip label="Product" value={productId} onChange={(v) => setParam("product", v || null)}
              options={[{ value: "", label: "All products" }, ...data.myProducts.map((p) => ({ value: p.id, label: p.name }))]} />
          )}
          {/* Type: what kind of item the table lists. After the product filter. */}
          {view === "answers" && (
            <Dropdown chip label="Type" value={tab} onChange={(v) => setParam("tab", v === "chatbot" ? null : v)}
              options={libraryTabs.map((t) => ({ value: t.id, label: t.label }))} />
          )}
        </div>
      </div>}

      {/* Urgency rules: "Test a message", one line under the category chips; its result is one line under it. */}
      {view === "rules" && data && (
        <TestMessage
          value={testInput}
          onChange={(v) => {
            setTestInput(v);
            if (!v.trim()) { setTested(""); setFlash(null); } // cleared: the result goes too
          }}
          onTest={() => {
            const text = testInput.trim();
            setTested(text);
            setPreviewNo((n) => n + 1);
            setFlash({ id: previewMatch(scope, text).id, at: Date.now() });
          }}
          result={preview ? { key: previewNo, rule: preview, hidden: !rules.some((r) => r.id === preview.id) } : null}
        />
      )}

      {/* key: the content fades in when the category or the type changes. */}
      <section key={`${view}-${cat}-${tab}`} id="library-panel" role="tabpanel" aria-labelledby={`library-view-${view}`} className={`${s.panel} motion-fade ${view === "answers" ? "" : "enter-list"}`}>
        {view === "answers" && (
          <>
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

          </>
        )}

        {toast.item && (
          <p key={toast.item.text}
            className={`${toast.item.kind === "ok" ? s.noticeOk : s.noticeError} ${toast.leaving ? "motion-leave" : "motion-toast"}`}
            role={toast.leaving ? undefined : toast.item.kind === "ok" ? "status" : "alert"}>
            {toast.item.kind === "error" && "⚠ "}{toast.item.text}
            {toast.item.undo && <> · <button type="button" className={s.toastAction} onClick={toast.item.undo}>Undo</button></>}
          </p>
        )}

        {view === "settings" && <ChatbotSettingsCards form={botForm} canEdit={isAdmin} />}

        {view !== "settings" && state.kind === "error" && (
          <div className={s.error} role="alert">
            <p>⚠ Couldn't load chatbot knowledge. {state.message}</p>
            <Button variant="secondary" onClick={reload}>Try again</Button>
          </div>
        )}

        {view !== "settings" && state.kind === "loading" && <LoadingTable />}

        {data && view === "rules" && (
          <>
            {query && rules.length === 0 ? (
              <div className={s.empty}>
                <p>No rules match your search.</p>
                <Button variant="link" onClick={() => { const n = new URLSearchParams(params); n.delete("q"); n.delete("cat"); setParams(n, { replace: true }); }}>
                  Clear filters
                </Button>
              </div>
            ) : (
              <RulesBoard
                rules={rules}
                matchedThisWeek={(r) => matchedThisWeek(r, data.conversations, scope, now)}
                isAdmin={isAdmin}
                searching={Boolean(query)}
                flashId={flash?.id ?? null}
                onEdit={(r) => { setNotice(null); setRuleForm({ rule: r }); }}
                onMove={moveRule}
                onDelete={(r) => { setNotice(null); setDeleting(r); }}
                onAdd={(u) => { setNotice(null); setRuleForm({ rule: null, urgency: u }); }}
              />
            )}
          </>
        )}

        {data && view === "answers" && lists[tab].length === 0 && (
          <div className={s.empty}>
            <p>
              {query || product ? "Nothing matches your search."
                : cat !== "all" ? `No ${currentTab.label.toLowerCase()} in ${catLabel} yet.`
                : tab === "technical" && editTechnical ? "No technical answers yet. Write one from Common issues." : currentTab.empty}
            </p>
            {filtersOn && (
              <Button variant="link" onClick={() => { const n = new URLSearchParams(params); n.delete("q"); n.delete("product"); n.delete("cat"); setParams(n, { replace: true }); }}>
                Clear filters
              </Button>
            )}
          </div>
        )}

        {data && view === "answers" && lists[tab].length > 0 && (
          <div key={params.toString()} className={`${s.card} ${listFade}`}>
            {tab === "chatbot" && (
              <Table head={["Question", "Answer", "Product", "Used", "Updated", "Live", OPEN_HEAD]} numeric={[3]} widths={WIDTHS_SWITCH} caption="Chatbot answers. Click a row or press Enter to edit it.">
                {lists.chatbot.map((b) => (
                  <tr key={b.id} {...rowProps(() => setAnswerForm({ mode: "edit", answer: b }), b.id === highlight)}>
                    <td>
                      <span className={s.qLine}>
                      <button type="button" id={`q-${b.id}`} tabIndex={-1} className={s.rowTitle} title={b.question} onClick={() => setAnswerForm({ mode: "edit", answer: b })}>{b.question}</button>
                      {/* Off: the text stays dark; only the switch is grey, plus a small grey "Off" tag. */}
                      <Tags>
                        {!b.active && <span className={s.tag}>Off</span>}
                        {b.active && notUsedThisWeek(b, now) && <NotUsedTag />}
                        {isFromCommonIssues(b) && <span className={s.tag}>From Common issues</span>}
                        {b.fromConversationId && <Link to={`${basePath()}/requests/${b.fromConversationId}`} className={s.tagLink} title={`From request #${b.fromConversationId}`}>From request #{b.fromConversationId}</Link>}
                      </Tags>
                      </span>
                    </td>
                    <td><span className={s.preview} title={b.answer}>{b.answer}</span></td>
                    <td className={s.muted}>{productLabel(data.products, b.productId)}</td>
                    <td className={s.num}>{b.timesUsed}×</td>
                    <td className={s.muted}>{shortDate(b.updatedAt)}</td>
                    <td className={s.switchCell}>
                      <RowSwitch label="Live: the chatbot uses this answer" describedBy={`q-${b.id}`} checked={b.active} saving={toggling === b.id} onChange={() => toggle(b)} />
                    </td>
                    <Chevron />
                  </tr>
                ))}
              </Table>
            )}

            {tab === "technical" && (
              <Table
                head={editTechnical ? ["Question", "Answer", "Product", "Used", "Updated", "Partners", OPEN_HEAD] : ["Question", "Answer", "Product", "Used", "Updated"]}
                numeric={[3]}
                widths={editTechnical ? WIDTHS_SWITCH : ["32%", "36%", "12%", "9%", "11%"]}
                caption={editTechnical ? "Technical answers. Partners see them read only. Click a row or press Enter to edit it." : "Technical answers from the dev team. Read only."}
              >
                {lists.technical.map((b) => {
                  // Ecomdy edits its technical answers; partners only view them.
                  const open = () => (editTechnical ? setAnswerForm({ mode: "edit", answer: b }) : setViewing(b));
                  return (
                    // Partners: read only, so no hover, no toggle, no "›" (the question still opens the details).
                    <tr key={b.id} {...(editTechnical ? rowProps(open) : {})}>
                      <td>
                        <span className={s.qLine}>
                        <button type="button" id={`q-${b.id}`} tabIndex={editTechnical ? -1 : undefined} className={s.rowTitle} title={b.question} onClick={open}>{b.question}</button>
                        <Tags>
                          <span className={s.tag}>{TECHNICAL_LABEL}</span>
                          {/* Off: text stays dark, a small grey "Off" tag (Ecomdy also has the switch). */}
                          {!b.active && <span className={s.tag}>{editTechnical ? "Off" : "Off · partners don't see it"}</span>}
                          {b.active && notUsedThisWeek(b, now) && <NotUsedTag />}
                        </Tags>
                        </span>
                      </td>
                      <td><span className={s.preview} title={b.answer}>{b.answer}</span></td>
                      <td className={s.muted}>{productLabel(data.products, b.productId)}</td>
                      <td className={s.num}>{b.timesUsed}×</td>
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
                  <tr key={r.id} {...rowProps(() => setReplyForm({ reply: r }))}>
                    <td><button type="button" tabIndex={-1} className={s.rowTitle} title={r.title} onClick={() => setReplyForm({ reply: r })}>{r.title}</button></td>
                    <td><span className={s.preview} title={r.body}>{r.body}</span></td>
                    <td>{r.issueType ? issueLabel[r.issueType] : "Any topic"}</td>
                    <td className={s.muted}>{shortDate(r.updatedAt)}</td>
                    <Chevron />
                  </tr>
                ))}
              </Table>
            )}

            {tab === "most-asked" && (
              <Table head={["Question", "Product", "Asked this month", "Chatbot answers", ""]} numeric={[2]} widths={["38%", "16%", "14%", "16%", "16%"]} caption="Most asked questions this month.">
                {lists["most-asked"].map((m) => (
                  <tr key={m.id} className={s.hoverRow}>
                    <td className={s.strong}><span className={s.preview} title={m.question}>{m.question}</span></td>
                    <td className={s.muted}>{productLabel(data.products, m.productId)}</td>
                    <td className={s.num}>{m.timesAsked}×</td>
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
          <RuleModal
            open={ruleForm !== null}
            rule={ruleForm?.rule ?? null}
            startCategory={(cat === "all" ? "other" : cat) as Category}
            startUrgency={ruleForm?.urgency}
            onClose={() => setRuleForm(null)}
            onSave={async (input: RuleInput) => {
              if (ruleForm?.rule) urgencyRules.update(scope, ruleForm.rule.id, input);
              else urgencyRules.add(scope, input);
              setNotice({ kind: "ok", text: ruleForm?.rule ? "Rule saved. Requests that match it use the new urgency." : "Rule added. The chatbot uses it from now on." });
              setRuleForm(null);
            }}
          />
          <Modal
            open={deleting !== null}
            title="Delete this rule?"
            onClose={() => setDeleting(null)}
            actions={
              <>
                <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
                <Button variant="secondary" className="admin-danger" onClick={() => {
                  if (!deleting) return;
                  urgencyRules.remove(scope, deleting.id);
                  setNotice({ kind: "ok", text: `Rule deleted: “${deleting.text}”.` });
                  setDeleting(null);
                }}>Delete rule</Button>
              </>
            }
          >
            {deleting && (() => {
              const n = linkedCount(deleting, data.conversations, scope);
              return (
                <div className={s.view}>
                  <p>“{deleting.text}” · {categoryTabs.find((c) => c.id === deleting.category)?.label}</p>
                  <p className={s.muted}>
                    {n === 0 ? "No requests use it right now." : `${n} ${n === 1 ? "request uses" : "requests use"} it. They'll use ${fallback ? `“${fallback.text}” (${urgencyLabel[fallback.urgency]} · ${hoursLabel(fallback.replyHours)})` : "Normal · 4h"} instead.`}
                  </p>
                </div>
              );
            })()}
          </Modal>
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
      <Modal
        open={pendingView !== null}
        title="Discard your changes?"
        onClose={() => setPendingView(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => { const v = pendingView!; setPendingView(null); botForm.discard(); showView(v); }}>Discard</Button>
            <Button onClick={() => setPendingView(null)}>Keep editing</Button>
          </>
        }
      >
        <p>You changed some chatbot settings but didn't save them. If you leave this tab now, those changes are lost.</p>
      </Modal>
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
function rowProps(open: () => void, highlighted = false) {
  return {
    className: highlighted ? `${s.row} ${s.highlight}` : s.row,
    tabIndex: 0,
    onClick: (e: MouseEvent<HTMLTableRowElement>) => clickRow(e, open),
    onKeyDown: (e: KeyboardEvent<HTMLTableRowElement>) => {
      if (e.key === "Enter" && e.target === e.currentTarget) { e.preventDefault(); open(); }
    },
  };
}

const OPEN_HEAD = <span className="sr-only">Open</span>;
// Tight right side: the Live switch (32px) gets a 72px column and the arrow 36px, so there's no big gap before the arrow.
// The first column takes what is left (room for its "From request #…" pill at 1024).
const WIDTHS_SWITCH = ["auto", "28%", "13%", "8%", "11%", "72px", "36px"];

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

/** Under the subtitle (both page tabs): this side's chatbot this month (lib/requestInfo, via lib/library). */
function BotStats() {
  const bot = chatbotStats(me);
  if (!bot) return null;
  return (
    <p className={s.stats}>
      <span><b><span className={s.botStar} aria-hidden="true">★</span> {bot.avgRating === null ? "–" : bot.avgRating.toFixed(1)}</b> chatbot rating</span>
      <span><b>{bot.helped.toLocaleString("en-GB")}</b> helped this month</span>
    </p>
  );
}

function Chevron() {
  return <td className={s.chevron} aria-hidden="true">›</td>;
}

function LockIcon() {
  return (
    <svg className={s.lock} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function Tags({ children }: { children: ReactNode }) {
  return <span className={s.tags}>{children}</span>;
}

/** `numeric`: the columns (0-based) that hold numbers; their header and cells are right-aligned (cells: className s.num). */
function Table({ head, widths, caption, numeric = [], children }: { head: ReactNode[]; widths: string[]; caption: string; numeric?: number[]; children: ReactNode }) {
  return (
    <table className={s.table}>
      <caption className="sr-only">{caption}</caption>
      <colgroup>{widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
      <thead>
        <tr>{head.map((h, i) => <th key={i} scope="col" className={numeric.includes(i) ? s.num : undefined}>{h || <span className="sr-only">Actions</span>}</th>)}</tr>
      </thead>
      {/* Rows come in one by one on the page's first load (lib/motion useEntrance). */}
      <tbody className="enter-rows">{children}</tbody>
    </table>
  );
}

function LoadingTable() {
  return (
    <div className={s.card}>
      <table className={s.table} aria-busy="true">
        <caption className="sr-only">Loading chatbot knowledge…</caption>
        <tbody aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: 5 }, (_, j) => <td key={j}><span className={s.bar} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr-only" role="status">Loading chatbot knowledge…</span>
    </div>
  );
}
