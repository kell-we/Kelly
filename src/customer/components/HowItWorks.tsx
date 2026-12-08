import { useEffect, useState } from "react";
import { ArrowUpIcon, ChatDotsIcon, ChatIcon, FileTextIcon, SparklesIcon, UserCheckIcon } from "./Icons";
import s from "./HowItWorks.module.css";

const STEPS = [
  { icon: ChatIcon, title: "Ask in your own words", text: "Type your question here or in the chat inside the product you use." },
  { icon: SparklesIcon, title: "The assistant answers in seconds", text: "You get the right steps and the help articles that fit your question." },
  { icon: UserCheckIcon, title: "A person joins if needed", text: "If the assistant can't solve it, someone from the support team replies in the same chat." },
];
const STEP_MS = 4000;

/**
 * "How getting help works": steps on the left, a sample chat on the right that plays the three stages.
 * The chat auto-advances every 4 s. Pointing at or clicking a step shows that stage and pauses; moving the
 * pointer off the steps resumes the auto-play from that step.
 * Reduced motion: no auto-play, the first step stays active until the user picks another.
 * The chat is an illustration (sample data), hidden from screen readers; the steps carry the content.
 * TO CONFIRM: how a team member is named to customers (proposed: first name + team).
 */
export function HowItWorks() {
  const [active, setActive] = useState(0);
  const [motionOk] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [paused, setPaused] = useState(false);
  const auto = motionOk && !paused;

  useEffect(() => {
    if (!auto) return;
    const t = window.setTimeout(() => setActive((a) => (a + 1) % STEPS.length), STEP_MS);
    return () => window.clearTimeout(t);
  }, [auto, active]);

  const pick = (i: number) => { setPaused(true); setActive(i); };
  const stage = (i: number) => [s.stage, active === i ? s.stageOn : s.stageOff].join(" ");

  return (
    <section aria-labelledby="how-it-works" className={s.how}>
      <div className={s.left}>
        <p className={s.eyebrow}>How it works</p>
        <h2 id="how-it-works" className={s.h2}>How getting help works</h2>
        <p className={s.sub}>Help first, never a dead end.</p>

        <ol className={s.steps} onMouseLeave={() => setPaused(false)}>
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li
              key={title}
              className={[s.step, active === i && s.stepOn].filter(Boolean).join(" ")}
              onMouseEnter={() => pick(i)}
              onClick={() => pick(i)}
            >
              <span className={s.stepIcon}><Icon size={20} /></span>
              <span className={s.stepBody}>
                <span className={s.stepTitle}>
                  <span className={s.stepNum} aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                  {title}
                </span>
                <span className={s.stepText}>{text}</span>
              </span>
              {/* Timer bar while auto-playing (restarts with the step) */}
              {auto && active === i && <span key={`bar-${i}`} className={s.timer} style={{ animationDuration: `${STEP_MS}ms` }} aria-hidden="true" />}
            </li>
          ))}
        </ol>
      </div>

      {/* Sample conversation (illustration) */}
      <div className={s.chat} aria-hidden="true">
        <div className={s.chatHead}>
          <span className={s.chatLogo}><ChatDotsIcon size={20} dotColor="var(--color-primary-light)" /></span>
          <span className={s.chatName}>Support Center</span>
          <span className={s.chatStatus}><span className={s.dot} /> Online</span>
        </div>

        <div className={s.thread}>
          <div className={stage(0)}>
            <p className={`${s.bubble} ${s.customer}`}>My top-up hasn't arrived yet. I sent $500 by bank transfer this morning.</p>
          </div>

          <div className={stage(1)}>
            <div className={s.botRow}>
              <span className={s.botIcon}><SparklesIcon size={16} /></span>
              <div className={s.botCol}>
                <p className={`${s.bubble} ${s.bot}`}>Bank transfers usually show within 2 hours. Yours was sent at 9:12, so it should arrive by 11:12.</p>
                <span className={s.article}><FileTextIcon size={16} /> How long does a top-up take?</span>
              </div>
            </div>
          </div>

          <div className={stage(2)}>
            <p className={s.joined}><span />Linh from the support team joined<span /></p>
            <div className={`${s.bubble} ${s.team}`}>
              <span className={s.teamName}>Linh · Support team</span>
              I've checked: your $500 top-up is on its way and will show within 30 minutes.
            </div>
          </div>
        </div>

        <div className={s.composer}>
          <span>Type a message…</span>
          <span className={s.send}><ArrowUpIcon size={16} /></span>
        </div>
      </div>
    </section>
  );
}
