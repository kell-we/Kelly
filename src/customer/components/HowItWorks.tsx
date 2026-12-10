import { useEffect, useRef, useState } from "react";
import { ArrowUpIcon, ChatIcon, FileTextIcon, SparklesIcon, UserCheckIcon } from "./Icons";
import s from "./HowItWorks.module.css";
import { ASSISTANT_NAME } from "../brand";
import { BotAvatar } from "./BotAvatar";

const STEPS = [
  { icon: ChatIcon, title: "Ask in your own words", text: "Type your question here or in the chat inside the product you use." },
  { icon: SparklesIcon, title: "The assistant answers in seconds", text: "You get the right steps and the help articles that fit your question." },
  { icon: UserCheckIcon, title: "A person joins if needed", text: "If the assistant can't solve it, someone from the support team replies in the same chat." },
];
const STEP_MS = 4000;

/**
 * "How getting help works": steps on the left, a sample chat on the right that plays the three stages.
 * The chat auto-advances every 4 s, but only while the section is on screen: it starts from step 1 each time
 * the viewer reaches it (half of it in view) and stops when they scroll away. Pointing at or clicking a step shows that stage and pauses; moving the
 * pointer off the steps resumes the auto-play from that step.
 * Reduced motion: no auto-play, the first step stays active until the user picks another.
 * The chat is an illustration (sample data), hidden from screen readers; the steps carry the content.
 * TO CONFIRM: how a team member is named to customers (proposed: first name + team).
 */
export function HowItWorks() {
  const [active, setActive] = useState(0);
  const [motionOk] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const auto = motionOk && !paused && inView;

  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      setInView(e.isIntersecting);
      if (e.isIntersecting) setActive(0); // reached the section: play from the start
    }, { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The progress line always moves on from wherever it is, so it never jumps: while playing it fills the
  // active step's third over 4 s (after a quick 350ms slide back to the step's start, e.g. looping from 3 to 1);
  // paused (pointing at a step), it eases to the end of the shown step. Before the viewer reaches the section
  // it stays empty.
  const fill = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = fill.current;
    const from = active / STEPS.length, to = (active + 1) / STEPS.length;
    let wait = STEP_MS;
    if (el) {
      const now = new DOMMatrixReadOnly(getComputedStyle(el).transform).d; // current fill (scaleY)
      el.getAnimations().forEach((a) => a.cancel());
      const at = (v: number) => ({ transform: `scaleY(${v})` });
      if (!motionOk) {
        el.style.transform = `scaleY(${to})`;
      } else if (!auto) {
        el.animate([at(now), at(inView ? to : 0)], { duration: 350, easing: "cubic-bezier(0.25, 0.1, 0.25, 1)", fill: "forwards" });
      } else {
        const back = Math.abs(now - from) > 0.01 ? 350 : 0; // slide to the step's start first, if not there
        wait = back + STEP_MS;
        el.animate(
          back
            ? [{ ...at(now), easing: "cubic-bezier(0.25, 0.1, 0.25, 1)" }, { ...at(from), offset: back / wait, easing: "linear" }, at(to)]
            : [{ ...at(from), easing: "linear" }, at(to)],
          { duration: wait, fill: "forwards" },
        );
      }
    }
    if (!auto) return;
    const t = window.setTimeout(() => setActive((a) => (a + 1) % STEPS.length), wait);
    return () => window.clearTimeout(t);
  }, [auto, active, motionOk, inView]);

  const pick = (i: number) => { setPaused(true); setActive(i); };
  const stage = (i: number) => [s.stage, active === i ? s.stageOn : s.stageOff].join(" ");

  return (
    <section ref={root} aria-labelledby="how-it-works" className={s.how}>
      <div>
        <p className={s.eyebrow}>How it works</p>
        <h2 id="how-it-works" className={s.h2}>How getting help works</h2>
        <p className={s.sub}>Help first, never a dead end.</p>

        <div className={s.stepsWrap} onMouseLeave={() => setPaused(false)}>
          {/* One progress line for all three steps (see the effect above) */}
          <span className={s.line} aria-hidden="true">
            <span ref={fill} className={s.lineFill} />
          </span>
        <ol className={s.steps}>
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
            </li>
          ))}
        </ol>
        </div>
      </div>

      {/* Sample conversation (illustration) */}
      <div className={s.chat} aria-hidden="true">
        <div className={s.chatHead}>
          <BotAvatar size={32} />
          <span className={s.chatName}>{ASSISTANT_NAME}</span>
          <span className={s.chatStatus}><span className={s.dot} /> Online</span>
        </div>

        <div className={s.thread}>
          <div className={stage(0)}>
            <p className={`${s.bubble} ${s.customer}`}>My top-up hasn't arrived yet. I sent $500 in USDT this morning.</p>
          </div>

          <div className={stage(1)}>
            <div className={s.botRow}>
              <span className={s.botIcon}><SparklesIcon size={16} /></span>
              <div className={s.botCol}>
                <p className={`${s.bubble} ${s.bot}`}>USDT top-ups are added once our team has checked your transaction ID and screenshot. Did you add both?</p>
                <span className={s.article}><FileTextIcon size={16} /> How long does a top-up take?</span>
              </div>
            </div>
          </div>

          <div className={stage(2)}>
            <p className={s.joined}><span />Linh from the support team joined<span /></p>
            <div className={`${s.bubble} ${s.team}`}>
              <span className={s.teamName}>Linh · Support team</span>
              I've checked your transaction: the $500 is now in your Ecomdy balance.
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
