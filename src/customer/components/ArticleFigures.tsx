import type { ReactNode } from "react";
import { CardIcon, CheckCircleIcon, ClockIcon, FileTextIcon, MegaphoneIcon, PlayIcon, ShieldIcon, BuildingIcon } from "./Icons";
import { BotAvatar } from "./BotAvatar";
import { asset } from "../lib/basePath";
import s from "./ArticleFigures.module.css";

/**
 * Pictures for help articles (user, 2026-12-17: "actual images instead of diagrams"; chose "Mix").
 *  - Where Ecomdy's own docs (docs.ecomdymedia.com) have a real screenshot, the article uses it as an ordinary
 *    image: public/articles/…, shown by ArticleImage below (Business Center sharing, the pricing table).
 *  - Everywhere else: a realistic product screen drawn in code (window, menu, forms, tables, chat), so it stays
 *    sharp and matches the site. Each shows only what its article states; example values (names, IDs, amounts)
 *    carry an "Example" tag. They are illustrations, not exact copies of the Ecomdy platform: TO CONFIRM against
 *    the real screens.
 * An article asks for one with ![Alt text](figure:<name> "Visible caption"). The drawing is hidden from screen
 * readers; the alt text describes it instead.
 */
const FIGURES: Record<string, () => ReactNode> = {
  "money-flow": AddFundScreen,
  "usdt-form": UsdtScreen,
  "account-steps": CreateAccountScreen,
  "appeal-steps": AppealChat,
  "campaign-tree": CampaignTable,
  "video-specs": PhoneVideo,
  "learning-phase": LearningCard,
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

/** A real screenshot (from Ecomdy's docs), in the same frame and with the same caption style. */
export function ArticleImage({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  const full = src.startsWith("/") ? asset(src) : src;
  return (
    <figure className={s.figure}>
      <div className={[s.stage, s.stageShot].join(" ")}>
        {/* Opens full size in a new tab: screenshots hold small text. */}
        <a className={s.shotLink} href={full} target="_blank" rel="noreferrer" aria-label={`${alt} (opens full size in a new tab)`}>
          <img className={s.shot} src={full} alt="" loading="lazy" />
        </a>
      </div>
      {caption && <figcaption className={s.caption}>{caption}</figcaption>}
    </figure>
  );
}

/* ---------- Shared parts of a product screen ---------- */

function Window({ title, children, side }: { title: string; children: ReactNode; side?: ReactNode }) {
  return (
    <div className={s.window}>
      <div className={s.chrome}>
        <span className={s.dots}><i /><i /><i /></span>
        <span className={s.url}>{title}</span>
      </div>
      <div className={side ? s.app : undefined}>
        {side}
        <div className={s.main}>{children}</div>
      </div>
    </div>
  );
}

/** The platform's left menu, with one item highlighted. */
function Sidebar({ active }: { active: "payment" | "ads" }) {
  return (
    <nav className={s.side}>
      <span className={s.sideLogo}><i />Ecomdy</span>
      <span className={[s.sideItem, active === "ads" && s.sideOn].filter(Boolean).join(" ")}><MegaphoneIcon size={14} />My ad account</span>
      <span className={[s.sideItem, active === "payment" && s.sideOn].filter(Boolean).join(" ")}><CardIcon size={14} />Payment</span>
      <span className={s.sideItem}><BuildingIcon size={14} />Business Center</span>
    </nav>
  );
}

function Field({ label, value, select, muted, mono }: { label: string; value: string; select?: boolean; muted?: boolean; mono?: boolean }) {
  return (
    <div className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      <span className={[s.input, muted && s.inputMuted, mono && s.inputMono].filter(Boolean).join(" ")}>
        {value}
        {select && <svg className={s.caret} viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></svg>}
      </span>
    </div>
  );
}

const Example = () => <span className={s.example}>Example</span>;
const Check = () => <svg className={s.tick} viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;

/* ---------- How long does a top-up take? The Payment page with the Add Fund window open ---------- */
function AddFundScreen() {
  return (
    <Window title="Ecomdy platform · Payment" side={<Sidebar active="payment" />}>
      <div className={s.pageHead}><strong>Payment</strong><Example /></div>
      <div className={s.balance}>
        <span className={s.fieldLabel}>Ecomdy balance</span>
        <span className={s.balanceValue}>$1,250.00</span>
        <span className={s.balanceHint}>Added once paid · can't run ads yet</span>
      </div>
      <div className={s.table}>
        <div className={[s.tr, s.th].join(" ")}><span>Ad account</span><span>Balance</span><span /></div>
        <div className={[s.tr, s.trOn].join(" ")}>
          <span className={s.acc}><b>Brightway Store 01</b><small>ID 7310 •••• 8626</small></span>
          <span>$80.00</span>
          <span className={s.btnSmall}>Add Fund</span>
        </div>
        <div className={s.tr}>
          <span className={s.acc}><b>Brightway Store 02</b><small>ID 7310 •••• 4410</small></span>
          <span>$312.50</span>
          <span className={[s.btnSmall, s.btnGhost].join(" ")}>Add Fund</span>
        </div>
      </div>
      <div className={s.modal}>
        <div className={s.modalHead}><strong>Add Fund</strong><span className={s.close}>×</span></div>
        <div className={s.accBox}><MegaphoneIcon size={14} /><span className={s.acc}><b>Brightway Store 01</b><small>ID 7310 •••• 8626</small></span></div>
        <Field label="Transfer Amount" value="$500.00" />
        <span className={s.note}><ClockIcon size={13} />In the ad account within 6 working hours</span>
        <span className={s.btn}>Apply</span>
      </div>
    </Window>
  );
}

/* ---------- Top up by USDT ---------- */
function UsdtScreen() {
  const methods = ["Card", "PayPal", "Payoneer", "Airwallex", "Payoneer Ticket", "PingPong", "USDT"];
  return (
    <Window title="Ecomdy platform · Add funds" side={<Sidebar active="payment" />}>
      <div className={s.pageHead}><strong>Add funds</strong><Example /></div>
      <div className={s.tabs}>{methods.map((m) => <span key={m} className={m === "USDT" ? s.tabOn : s.tab}>{m}</span>)}</div>
      <div className={s.row2}>
        <Field label="Coin" value="USDT" select />
        <Field label="Network" value="Your choice" select muted />
      </div>
      <div className={s.amount}>
        <span className={s.fieldLabel}>Send exactly</span>
        <span className={s.amountValue}>500.37 <small>USDT</small><span className={s.copy}>Copy</span></span>
        <span className={s.amountHint}>Don't round it: the exact amount is how we recognise your payment.</span>
      </div>
      <Field label="Transaction ID" value="0x8f3a…c41e" mono />
      <div className={s.upload}><CheckCircleIcon size={16} /><span><strong>transfer-screenshot.png</strong> · uploaded</span></div>
      <span className={[s.btn, s.btnRight].join(" ")}>Done</span>
    </Window>
  );
}

/* ---------- How do I get an ad account? ---------- */
function CreateAccountScreen() {
  const steps = [
    { t: "Connect TikTok for Business", done: true },
    { t: "Connect a Business Center", done: true },
    { t: "Create the ad account", done: false },
  ];
  return (
    <Window title="Ecomdy platform · My ad account" side={<Sidebar active="ads" />}>
      <div className={s.stepper}>
        {steps.map((st, i) => (
          <span key={st.t} className={st.done ? s.stepDone : s.stepNow}>
            <span className={s.stepDot}>{st.done ? <Check /> : i + 1}</span>
            <span>{st.t}</span>
          </span>
        ))}
      </div>
      <div className={s.formCard}>
        <div className={s.pageHead}><strong>Create ad account</strong><Example /></div>
        <Field label="Business Center" value="Brightway BC" select />
        <div className={s.row2}>
          <Field label="Ad account name" value="Brightway Store 01" />
          <Field label="Time zone" value="(UTC+07:00) Bangkok" select />
        </div>
        <div className={s.row2}>
          <Field label="Business name" value="Brightway Ads" />
          <Field label="Company website" value="brightway.example" muted />
        </div>
        <span className={[s.btn, s.btnRight].join(" ")}>Create new</span>
      </div>
      <div className={s.toast}><CheckCircleIcon size={16} />Your ad account has been created successfully!</div>
    </Window>
  );
}

/* ---------- How do I appeal a block? The appeal in the chat ---------- */
function AppealChat() {
  return (
    <div className={s.chat}>
      <div className={s.chatHead}>
        <BotAvatar size={28} />
        <span className={s.acc}><b>HiDY</b><small>Ecomdy Support</small></span>
        <span className={s.pillCyan}>Appeal in review</span>
      </div>
      <div className={s.chatBody}>
        <div className={s.blockNote}>
          <ShieldIcon size={14} />
          <span className={s.acc}><b>Ad account blocked</b><small>Reason shown in the block notice</small></span>
        </div>
        <div className={s.me}>
          I'd like to appeal. We're allowed to sell this brand, and I've removed the ad. Proof attached.
          <span className={s.files}>
            <span className={s.file}><FileTextIcon size={12} />authorisation-letter.pdf</span>
            <span className={s.file}><FileTextIcon size={12} />ad-before-after.png</span>
          </span>
        </div>
        <div className={s.them}>
          Thanks, we've got your appeal and our team is checking it. We'll reply right here, and by email if you've left.
        </div>
        <div className={s.typing}><i /><i /><i /></div>
      </div>
      <div className={s.composer}>Write a message…</div>
    </div>
  );
}

/* ---------- Set up a campaign that performs: an Ads Manager style list ---------- */
function CampaignTable() {
  const groups = [
    { name: "Ad group A", aud: "Broad audience" },
    { name: "Ad group B", aud: "Lookalike audience" },
    { name: "Ad group C", aud: "Custom audience" },
  ];
  const tints = ["#c7d2fe", "#a5f3fc", "#fbcfe8", "#fde68a", "#bbf7d0", "#ddd6fe", "#fecaca", "#bae6fd", "#e9d5ff"];
  return (
    <Window title="Ads Manager · Campaigns">
      <div className={s.pageHead}><strong>Campaigns</strong><Example /></div>
      <div className={s.camp}>
        <span className={s.campCaret}>▾</span>
        <span className={s.acc}><b>Summer sale</b><small>Objective: Product Sales · daily budget</small></span>
        <span className={s.pillGreen}>Active</span>
      </div>
      {groups.map((g, gi) => (
        <div key={g.name} className={s.group}>
          <span className={s.acc}><b>{g.name}</b><small>{g.aud}</small></span>
          <span className={s.thumbs}>
            {[0, 1, 2].map((j) => (
              <span key={j} className={s.thumb} style={{ background: `linear-gradient(160deg, ${tints[gi * 3 + j]}, #fff)` }}>
                <PlayIcon size={10} />
              </span>
            ))}
          </span>
          <span className={s.groupMeta}>3 videos</span>
        </div>
      ))}
      <div className={s.keyRow}>
        <span><b>3–5</b> different ad groups</span>
        <span><b>3–5</b> different videos in each</span>
      </div>
    </Window>
  );
}

/* ---------- Video specs: a phone showing a vertical video ---------- */
function PhoneVideo() {
  return (
    <div className={s.video}>
      <div className={s.phone}>
        <div className={s.screen}>
          <span className={s.ratio}>9:16</span>
          <span className={s.vidPlay}><PlayIcon size={20} /></span>
          <span className={s.rail}><i /><i /><i /></span>
          <span className={s.vidText}>
            <b>@brightway.store</b>
            <small>Unboxing our best seller · Sponsored</small>
            <span className={s.cta}>Shop now</span>
          </span>
          <span className={s.progress}><i /></span>
        </div>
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

/* ---------- Learning phase: an ad group card in Ads Manager ---------- */
function LearningCard() {
  // A cost line that moves around while TikTok learns, then settles. Shape only, no real numbers.
  const learning = "M0 70 C20 30 40 95 60 50 S100 20 120 72 S160 100 180 48 S220 70 240 58";
  const after = "M240 58 C270 52 300 60 330 55 S390 58 420 56 S470 57 500 56";
  return (
    <Window title="Ads Manager · Ad group">
      <div className={s.learnHead}>
        <span className={s.acc}><b>Ad group A</b><small>Summer sale</small></span>
        <span className={s.pillAmber}><ClockIcon size={12} />Learning</span>
        <Example />
      </div>
      <div className={s.learnStats}>
        <div>
          <span className={s.fieldLabel}>Conversions so far</span>
          <span className={s.learnNum}>23 <small>of ~50</small></span>
          <span className={s.bar}><i style={{ width: "46%" }} /></span>
        </div>
        <div>
          <span className={s.fieldLabel}>Cost per result</span>
          <span className={s.learnNote}>Moves around while learning</span>
        </div>
      </div>
      <svg className={s.learnChart} viewBox="0 0 500 120" preserveAspectRatio="none">
        <rect x="0" y="0" width="240" height="120" className={s.learnZone} />
        <path d={learning} className={s.learnLine} />
        <path d={after} className={s.learnLine} />
        <path d="M240 0v120" className={s.learnMark} />
      </svg>
      <div className={s.learnLabels}>
        <div style={{ width: "48%" }}><strong>Learning</strong><span>First ~50 conversions: slow delivery, costs change day to day</span></div>
        <div style={{ width: "52%" }}><strong>After learning</strong><span>Settles. Change as little as possible</span></div>
      </div>
    </Window>
  );
}
