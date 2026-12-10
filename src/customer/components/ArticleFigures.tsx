import type { ReactNode } from "react";
import { CardIcon, CheckCircleIcon, ChatIcon, MegaphoneIcon, ShieldIcon, BuildingIcon, UserCheckIcon, InboxIcon } from "./Icons";
import s from "./ArticleFigures.module.css";

/**
 * Illustrations for help articles, drawn in code with the site's own colours (no photos, no screenshots,
 * nothing that can go out of date with Ecomdy's product). An article asks for one with a markdown image whose
 * address is "figure:<name>", e.g. ![Alt text for screen readers](figure:money-flow "Visible caption").
 * Only facts the article itself states are drawn. Example values (amounts, IDs) are marked "Example".
 * The drawing is hidden from screen readers; the alt text describes it instead.
 */
const FIGURES: Record<string, () => ReactNode> = {
  "money-flow": MoneyFlow,
  "usdt-form": UsdtForm,
  "account-steps": AccountSteps,
  "appeal-steps": AppealSteps,
  "campaign-tree": CampaignTree,
  "video-specs": VideoSpecs,
  "learning-phase": LearningPhase,
  "pricing-sum": PricingSum,
};

export function hasArticleFigure(name: string) {
  return name in FIGURES;
}

export function ArticleFigure({ name, alt, caption }: { name: string; alt: string; caption?: string }) {
  const Draw = FIGURES[name];
  if (!Draw) return null;
  return (
    <figure className={s.figure}>
      <div className={s.stage} role="img" aria-label={alt}>
        <div aria-hidden="true" className={s.drawing}><Draw /></div>
      </div>
      {caption && <figcaption className={s.caption}>{caption}</figcaption>}
    </figure>
  );
}

/* ---------- How long does a top-up take? ---------- */
function MoneyFlow() {
  return (
    <div className={s.flow}>
      <Node icon={<CardIcon size={18} />} title="You pay" sub="By card, PayPal, Payoneer, Airwallex or transfer" />
      <Arrow label="Added once paid (transfers: after our check)" />
      <Node icon={<InboxIcon size={18} />} title="Ecomdy balance" sub="Can't run ads yet" />
      <Arrow label="Add Fund · within 6 working hours" />
      <Node icon={<MegaphoneIcon size={18} />} title="Ad account" sub="Your campaigns spend from here" accent />
    </div>
  );
}

function Node({ icon, title, sub, accent }: { icon: ReactNode; title: string; sub: string; accent?: boolean }) {
  return (
    <div className={[s.node, accent && s.nodeAccent].filter(Boolean).join(" ")}>
      <span className={s.nodeIcon}>{icon}</span>
      <strong className={s.nodeTitle}>{title}</strong>
      <span className={s.nodeSub}>{sub}</span>
    </div>
  );
}

function Arrow({ label }: { label: string }) {
  return (
    <div className={s.arrow}>
      <span className={s.arrowLabel}>{label}</span>
      <svg className={s.arrowLine} viewBox="0 0 64 12" preserveAspectRatio="none"><path d="M0 6h60M54 1l6 5-6 5" /></svg>
    </div>
  );
}

/* ---------- Top up by Payoneer Ticket, PingPong or USDT ---------- */
function UsdtForm() {
  return (
    <div className={s.mock}>
      <div className={s.mockHead}>
        <strong>Add funds · USDT</strong>
        <span className={s.example}>Example</span>
      </div>
      <div className={s.mockRow2}>
        <Field label="Coin" value="USDT" select />
        <Field label="Network" value="Choose a network" select muted />
      </div>
      <div className={s.amount}>
        <span className={s.fieldLabel}>Send exactly</span>
        <span className={s.amountValue}>500.37 <small>USDT</small></span>
        <span className={s.amountHint}>Don't round it: the exact amount is how we recognise your payment.</span>
      </div>
      <Field label="Transaction ID (TxID)" value="Paste the ID of your transfer" muted mono />
      <div className={s.upload}>
        <CheckCircleIcon size={16} />
        <span><strong>transfer-screenshot.png</strong> · shows the amount, date and TxID</span>
      </div>
    </div>
  );
}

function Field({ label, value, select, muted, mono }: { label: string; value: string; select?: boolean; muted?: boolean; mono?: boolean }) {
  return (
    <div className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      <span className={[s.input, muted && s.inputMuted, mono && s.inputMono].filter(Boolean).join(" ")}>
        {value}{select && <svg className={s.caret} viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg>}
      </span>
    </div>
  );
}

/* ---------- Step flows ---------- */
function Steps({ steps }: { steps: { icon: ReactNode; title: string; sub: string; done?: boolean }[] }) {
  return (
    <div className={s.steps}>
      {steps.map((st, i) => (
        <div key={i} className={[s.step, st.done && s.stepDone].filter(Boolean).join(" ")}>
          <span className={s.stepTop}>
            <span className={s.stepNum}>{i + 1}</span>
            <span className={s.stepIcon}>{st.icon}</span>
          </span>
          <strong className={s.stepTitle}>{st.title}</strong>
          <span className={s.stepSub}>{st.sub}</span>
        </div>
      ))}
    </div>
  );
}

function AccountSteps() {
  return (
    <Steps steps={[
      { icon: <UserCheckIcon size={18} />, title: "Connect TikTok for Business", sub: "Sign in and accept all the permissions" },
      { icon: <BuildingIcon size={18} />, title: "Connect a Business Center", sub: "Choose one, or create a new one" },
      { icon: <MegaphoneIcon size={18} />, title: "Create the ad account", sub: "Ready to use straight away", done: true },
    ]} />
  );
}

function AppealSteps() {
  return (
    <Steps steps={[
      { icon: <ShieldIcon size={18} />, title: "Send your appeal", sub: "Answer the block reason and attach proof" },
      { icon: <UserCheckIcon size={18} />, title: "Our team checks it", sub: "We ask in the chat if we need more" },
      { icon: <ChatIcon size={18} />, title: "You get the answer", sub: "In the same chat, and by email if you've left", done: true },
    ]} />
  );
}

/* ---------- Set up a campaign that performs ---------- */
function CampaignTree() {
  const groups = ["Ad group A", "Ad group B", "Ad group C"];
  return (
    <div className={s.tree}>
      <div className={s.treeRoot}>
        <strong>Campaign</strong>
        <span>Objective · budget</span>
      </div>
      <svg className={s.treeLines} viewBox="0 0 300 28" preserveAspectRatio="none">
        <path d="M150 0v14M50 14h200M50 14v14M150 14v14M250 14v14" />
      </svg>
      <div className={s.treeGroups}>
        {groups.map((g, i) => (
          <div key={g} className={s.treeCol}>
            <div className={s.treeGroup}>
              <strong>{g}</strong>
              <span>{["Broad audience", "Lookalike audience", "Custom audience"][i]}</span>
            </div>
            <div className={s.treeAds}>
              {[0, 1, 2].map((j) => <span key={j} className={s.treeAd}><svg viewBox="0 0 24 24"><path d="M9 7.5v9l7.5-4.5Z" /></svg></span>)}
            </div>
          </div>
        ))}
      </div>
      <div className={s.treeKey}>
        <span><b>3–5</b> different ad groups</span>
        <span><b>3–5</b> different videos in each</span>
      </div>
    </div>
  );
}

function VideoSpecs() {
  return (
    <div className={s.video}>
      <div className={s.phone}>
        <span className={s.phoneTag}>9:16</span>
        <span className={s.play}><svg viewBox="0 0 24 24"><path d="M9 7v10l8-5Z" /></svg></span>
        <span className={s.phoneSound}>
          <svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
          Sound on
        </span>
      </div>
      <div className={s.specs}>
        <Spec k="Shape" v="Vertical, full screen (9:16)" />
        <Spec k="Quality" v="720p or higher" />
        <Spec k="Sound" v="Always on" />
        <div className={s.length}>
          <span className={s.specK}>Length</span>
          <div className={s.lengthBar}>
            <span className={s.lengthMin} style={{ left: `${(10 / 60) * 100}%` }} />
            <span className={s.lengthBest} style={{ left: `${(21 / 60) * 100}%`, width: `${(13 / 60) * 100}%` }} />
          </div>
          <div className={s.lengthScale}>
            <span>0s</span>
            <span style={{ left: `${(10 / 60) * 100}%` }}>10s min</span>
            <span className={s.lengthBestLabel} style={{ left: `${(27.5 / 60) * 100}%` }}>21–34s best</span>
            <span>60s</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Spec({ k, v }: { k: string; v: string }) {
  return <div className={s.spec}><span className={s.specK}>{k}</span><span className={s.specV}>{v}</span></div>;
}

function LearningPhase() {
  // A cost line that moves around while TikTok learns, then settles. Shape only, no real numbers.
  const learning = "M0 70 C20 30 40 95 60 50 S100 20 120 72 S160 100 180 48 S220 70 240 58";
  const after = "M240 58 C270 52 300 60 330 55 S390 58 420 56 S470 57 500 56";
  return (
    <div className={s.learn}>
      <div className={s.learnTop}>
        <span className={s.learnLegend}><i /> Cost per result</span>
        <span className={s.example}>Shape only</span>
      </div>
      <svg className={s.learnChart} viewBox="0 0 500 120" preserveAspectRatio="none">
        <rect x="0" y="0" width="240" height="120" className={s.learnZone} />
        <path d={learning} className={s.learnLine} />
        <path d={after} className={s.learnLine} />
        <path d="M240 0v120" className={s.learnMark} />
      </svg>
      <div className={s.learnLabels}>
        <div style={{ width: "48%" }}>
          <strong>Learning</strong>
          <span>First ~50 conversions: delivery can be slow and costs change day to day</span>
        </div>
        <div style={{ width: "52%" }}>
          <strong>After learning</strong>
          <span>TikTok knows who to show your ads to. Change as little as possible</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Pricing ---------- */
function PricingSum() {
  return (
    <div className={s.sum}>
      <div className={s.sumPart}><strong>Service fee</strong></div>
      <span className={s.sumOp}>+</span>
      <div className={s.sumPart}><strong>Gate fee</strong></div>
      <span className={s.sumOp}>=</span>
      <div className={[s.sumPart, s.sumTotal].join(" ")}><strong>Total fee</strong></div>
    </div>
  );
}
