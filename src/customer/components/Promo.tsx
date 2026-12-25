import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { MeshGradient } from "@paper-design/shaders-react";
import { BotAvatar } from "./BotAvatar";
import { AWARDS, STATS, TESTIMONIALS, VIDEO } from "../content/promo";
import { asset } from "../lib/basePath";
import { ArrowUpRightIcon, ChatIcon, FileTextIcon, HistoryIcon, MaximizeIcon, MinimizeIcon, PauseIcon, PlayIcon, VolumeIcon, VolumeXIcon } from "./Icons";
import s from "./Promo.module.css";

/**
 * "Watch how it works": replaces v1's How it works steps (supervisor, 2026-12-11: remove the text guide, show
 * a marketing video instead). Until the video exists, a "coming soon" frame keeps its place.
 */
// The video's three parts, with the second they start at (from the video's own timeline). The panel of the part
// that's playing lights up; clicking a panel jumps the video there.
const STEPS = [
  { at: 0, icon: ChatIcon, title: "Ask in your own words", text: "Type your question. No sign-in, no forms." },
  { at: 11.3, clip: asset("/video/hidy-how-it-works-step2.mp4"), icon: FileTextIcon, title: "Get the steps in seconds", text: "Clear steps and the help articles that fit your question." },
  { at: 19.6, clip: asset("/video/hidy-how-it-works-step3.mp4"), icon: HistoryIcon, title: "Follow-ups in the same chat", text: "If it needs checking, we reply in the same chat." },
];

/** Lets the steps read and move the video. */
interface PlayerApi { time: () => number; duration: () => number; seek: (t: number, byClick?: boolean) => void }

export function VideoSection() {
  const api = useRef<PlayerApi | null>(null);
  const [active, setActive] = useState(0);
  const fill = useRef<HTMLSpanElement>(null);

  // Follow the video: which part is playing, and the progress line down the panels (smooth, every frame).
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = api.current;
      if (p) {
        const t = p.time(), end = p.duration() || 38;
        let i = 0;
        while (i < STEPS.length - 1 && t >= STEPS[i + 1].at) i++;
        const from = STEPS[i].at, to = i < STEPS.length - 1 ? STEPS[i + 1].at : end;
        const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
        if (fill.current) fill.current.style.transform = `scaleY(${((i + k) / STEPS.length).toFixed(4)})`;
        setActive((a) => (a === i ? a : i));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Entrance (user, 2026-12-17; made bigger 2026-12-17): when the section is a third on screen it plays once:
  // the heading rises out of a blur, the video card glides up and grows, the step panels slide in one after
  // another and the progress track draws down. Reduced motion: shown straight away.
  const root = useRef<HTMLElement>(null);
  const [entered, setEntered] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const el = root.current;
    if (entered || !el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setEntered(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, [entered]);
  // The video starts as its card begins to appear (still faded), so the still picture never flashes before
  // playback swaps it for the first frame, and the video opening plays while the card grows. At once with reduced motion.
  const [ready, setReady] = useState(entered);
  useEffect(() => {
    if (!entered || ready) return;
    const t = window.setTimeout(() => setReady(true), 300);
    return () => window.clearTimeout(t);
  }, [entered, ready]);

  return (
    <section ref={root} aria-labelledby="video" className={[s.video, VIDEO.src && s.videoSplit, s.enter, entered && s.entered].filter(Boolean).join(" ")}>
      <div className={s.side}>
        <p className={s.eyebrow}>How it works</p>
        <h2 id="video" className={s.h2}>{VIDEO.title}</h2>
        <p className={s.sub}>Ask, get the steps and get follow-ups, all in one chat.</p>
        {VIDEO.src && (
          <div className={s.stepsWrap}>
            <span className={s.line} aria-hidden="true"><span ref={fill} className={s.lineFill} /></span>
            <ol className={s.steps}>
              {STEPS.map(({ at, icon: Icon, title, text }, i) => (
                <li key={title}>
                  <button type="button" className={[s.step, active === i && s.stepOn].filter(Boolean).join(" ")}
                    aria-current={active === i ? "step" : undefined}
                    // Pointing at a panel plays that part (unless it's already playing); a click or tap does too.
                    onMouseEnter={() => { if (active !== i) api.current?.seek(at); }}
                    onClick={() => { if (active !== i) api.current?.seek(at, true); else api.current?.seek(api.current.time(), true); }}>
                    <span className={s.stepIcon} aria-hidden="true"><Icon size={20} /></span>
                    <span className={s.stepBody}>
                      <span className={s.stepTitle}><span className={s.stepNum} aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>{title}</span>
                      <span className={s.stepText}>{text}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      {VIDEO.src ? (
        <VideoPlayer api={api} ready={ready} />
      ) : (
        <div className={s.frame}>
          <div className={s.placeholder} role="img" aria-label="Video coming soon">
            <span className={s.play} aria-hidden="true"><PlayIcon size={28} /></span>
            <span className={s.soon}>Video coming soon · {VIDEO.length}</span>
          </div>
        </div>
      )}
    </section>
  );
}

/** The video starts at half volume (user, 2026-12-16: 75% was still too loud). */
const START_VOLUME = 0.5;

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/**
 * Our own controls instead of the browser's, so play, time, progress, sound and full screen sit in ONE bar at the
 * bottom (Safari splits sound and full screen into separate pills at the top). The bar hides 2.5 s after the
 * mouse stops while playing, and stays while paused or while a control has keyboard focus.
 * Autoplay (user, 2026-12-16): starts MUTED (browsers block autoplay with sound) when half the video is on
 * screen, loops, pauses when scrolled away. A manual pause wins: it won't restart by itself. Reduced motion:
 * no autoplay, the play button in the bar starts it.
 * No voice-over: every step is written on screen, so no caption file is needed.
 */
function VideoPlayer({ api, ready }: { api: MutableRefObject<PlayerApi | null>; ready: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const hideTimer = useRef<number>(0);
  const [playing, setPlaying] = useState(false);
  const userPaused = useRef(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(START_VOLUME);
  const [full, setFull] = useState(false);
  // The bar shows only while the pointer is over the video (or a tap on touch screens, or keyboard focus in it).
  const [shown, setShown] = useState(false);
  // Safari blocks all autoplay in Low Power Mode. Safari still plays an MP4 inside <img> (as a silent moving
  // picture), so it plays that instead; a click swaps in the real video with sound and controls.
  const [still, setStill] = useState(false);

  // Autoplay with sound whenever the section comes on screen, always from the start; pause when it leaves.
  // Browsers only allow sound once the visitor has clicked, tapped or pressed a key on the page. Before that
  // the video starts muted, and the sound comes on at the visitor's first click, tap or key press anywhere.
  // If they turn the sound off themselves, it stays off.
  const userMuted = useRef(false);
  // Waits for the section's entrance (ready), so the video starts once its card has landed.
  const readyRef = useRef(ready);
  const playRef = useRef<() => void>(() => {});
  useEffect(() => { readyRef.current = ready; if (ready) playRef.current(); }, [ready]);
  const [round, setRound] = useState(0); // restarts the Safari Low Power picture from the start
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.volume = START_VOLUME;
    let onScreen = false;
    const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
    const tryPlay = () => {
      if (!readyRef.current || !onScreen || userPaused.current || !v.paused) return;
      v.muted = userMuted.current;
      v.play().catch((err: DOMException) => {
        if (err?.name !== "NotAllowedError") return;
        v.muted = true; // no click yet: start muted
        v.play().catch((e2: DOMException) => { if (e2?.name === "NotAllowedError" && safari) setStill(true); });
      });
    };
    playRef.current = tryPlay;
    // First click / tap / key press: turn the sound on (and swap the Low Power picture for the real video).
    // Clicks on the video itself are handled by the player (toggle, sound button), not here.
    const unlock = (e: Event) => {
      if (!onScreen || userMuted.current || frame.current?.contains(e.target as Node)) return;
      if (v.muted) v.muted = false;
      setStill((s) => { if (s) { v.muted = false; void v.play(); } return false; });
      if (v.paused && !userPaused.current) void v.play();
    };
    const kinds = ["pointerdown", "keydown", "touchend"] as const;
    kinds.forEach((k) => window.addEventListener(k, unlock, { capture: true }));
    // Leaving the page (another tab, another app, minimised): pause, so nothing plays in the background.
    // Coming back: carry on from the same spot, if the video is still on screen and wasn't paused on purpose.
    const away = () => { if (!v.paused) v.pause(); };
    const back = () => { if (document.visibilityState === "visible" && document.hasFocus()) tryPlay(); };
    const onVisibility = () => (document.hidden ? away() : back());
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", away);
    window.addEventListener("focus", back);
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) tryPlay();
      else {
        // Left the section: next time it starts again from the beginning.
        if (!v.paused) v.pause();
        v.currentTime = 0;
        userPaused.current = false;
        setRound((r) => r + 1);
      }
    }, { threshold: 0.3 });
    io.observe(v);
    v.addEventListener("canplay", tryPlay);
    return () => {
      io.disconnect(); v.removeEventListener("canplay", tryPlay);
      kinds.forEach((k) => window.removeEventListener(k, unlock, { capture: true }));
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", away);
      window.removeEventListener("focus", back);
    };
  }, []);

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => { document.removeEventListener("fullscreenchange", onFs); window.clearTimeout(hideTimer.current); };
  }, []);

  // Touch: a tap shows the bar for a few seconds (there's no hover).
  const wake = () => {
    setShown(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setShown(false), 3000);
  };
  const touchTap = useRef(false);
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (still) { setStill(false); userPaused.current = false; v.muted = userMuted.current; void v.play(); return; }
    // Playing muted only because the browser required it: the first click on it turns the sound on.
    if (!v.paused && v.muted && !userMuted.current) { v.muted = false; return; }
    if (v.paused || v.ended) { userPaused.current = false; void v.play(); } else { userPaused.current = true; v.pause(); }
  };
  const seek = (t: number) => { if (video.current) video.current.currentTime = t; setTime(t); };
  // Safari Low Power picture: it can't report its time, so count from when it (re)started.
  // stillAt: the part (seconds) a hover on a step panel restarted the picture from (#t= in the address).
  const stillStart = useRef(0);
  const [stillAt, setStillAt] = useState(0);
  useEffect(() => { if (still) stillStart.current = performance.now(); }, [still, round, stillAt]);
  useEffect(() => { setStillAt(0); }, [round]);
  // For the step panels: jump to a part and play it (a click, so the browser allows sound).
  api.current = {
    time: () => still
      ? stillAt + ((performance.now() - stillStart.current) / 1000) % ((video.current?.duration || 38) - stillAt)
      : video.current?.currentTime ?? 0,
    duration: () => video.current?.duration || 0,
    seek: (t, byClick = false) => {
      const v = video.current;
      if (!v) return;
      // Safari without autoplay shows a moving picture, which can't jump (it ignores #t=): a hover swaps in a
      // silent clip that starts at that part (public/video/…-stepN.mp4; without this, hovering did nothing until
      // the first click). A click swaps in the real video.
      if (still && !byClick) { setStillAt(t); return; }
      setStill(false);
      userPaused.current = false;
      if (Math.abs(v.currentTime - t) > 0.05) v.currentTime = t;
      // Sound only on a click: unmuting without one makes the browser pause the video.
      if (byClick && !userMuted.current) v.muted = false;
      void v.play().catch(() => { v.muted = true; void v.play().catch(() => {}); });
    },
  };
  const toggleMute = () => { const v = video.current; if (!v) return; v.muted = !v.muted; userMuted.current = v.muted; if (!v.muted && v.volume === 0) v.volume = 0.6; };
  const setVol = (x: number) => { const v = video.current; if (!v) return; v.volume = x; v.muted = x === 0; userMuted.current = x === 0; };
  const toggleFull = () => {
    const f = frame.current, v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (f?.requestFullscreen) void f.requestFullscreen();
    else v?.webkitEnterFullscreen?.(); // iPhone: only the video itself can go full screen
  };
  const quiet = muted || volume === 0;
  const pct = dur ? (time / dur) * 100 : 0;

  return (
    <div
      ref={frame}
      className={[s.frame, s.playerFrame, !shown && s.idle, full && s.full].filter(Boolean).join(" ")}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { window.clearTimeout(hideTimer.current); setShown(true); } }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setShown(false); }}
      onPointerDown={(e) => { touchTap.current = e.pointerType !== "mouse"; }}
    >
      <video
        ref={video} className={s.player} src={VIDEO.src} poster={VIDEO.poster || undefined} preload="auto" playsInline muted loop
        aria-label={`${VIDEO.title} (${VIDEO.length})`}
        onClick={() => {
          // Touch: the first tap only brings the bar up; a tap while it's up plays/pauses.
          if (touchTap.current && !shown) { wake(); return; }
          if (touchTap.current) wake();
          toggle();
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onVolumeChange={(e) => { setMuted(e.currentTarget.muted); setVolume(e.currentTarget.volume); }}
      />
      {still && (
        <img key={`${round}-${stillAt}`} src={STEPS.find((p) => p.at === stillAt)?.clip ?? VIDEO.src} className={s.player + " " + s.still} alt="" aria-hidden="true"
          onClick={toggle} onError={() => setStill(false)} />
      )}
      <div className={s.bar} hidden={still}>
        <button type="button" className={s.ctl} onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
        </button>
        <span className={s.time} aria-hidden="true">{clock(time)} / {clock(dur)}</span>
        <input
          type="range" className={s.seek} min={0} max={dur || 0} step={0.1} value={time}
          onChange={(e) => seek(Number(e.currentTarget.value))}
          aria-label="Seek" aria-valuetext={`${clock(time)} of ${clock(dur)}`}
          style={{ "--fill": `${pct}%` } as React.CSSProperties}
        />
        <div className={s.sound}>
          <button type="button" className={s.ctl} onClick={toggleMute} aria-label={quiet ? "Unmute" : "Mute"}>
            {quiet ? <VolumeXIcon size={18} /> : <VolumeIcon size={18} />}
          </button>
          <input
            type="range" className={s.vol} min={0} max={1} step={0.05} value={quiet ? 0 : volume}
            onChange={(e) => setVol(Number(e.currentTarget.value))} aria-label="Volume"
            style={{ "--fill": `${(quiet ? 0 : volume) * 100}%` } as React.CSSProperties}
          />
        </div>
        <button type="button" className={s.ctl} onClick={toggleFull} aria-label={full ? "Exit full screen" : "Full screen"}>
          {full ? <MinimizeIcon size={18} /> : <MaximizeIcon size={18} />}
        </button>
      </div>
    </div>
  );
}

/** Initials for the avatar circle, when a review has no photo. */
function initials(name: string) {
  const parts = name.replace(/[^\p{L}\s]/gu, "").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/**
 * "Why Ecomdy": customer reviews, after the testimonials on ecomdymedia.com (user, 2026-12-16): big centred heading,
 * a "TESTIMONIALS" label with a red square, and a row of review cards that glides left on its own, without end,
 * faded at both edges (like the main site), in HiDY's light style. Hovering or focusing a card stops the row and
 * that card lifts with the blue/cyan glow (Kelly's favourite hover, from v1's topic tiles). A pause button stops
 * it for good (moving content needs one, WCAG 2.2.2). Reduced motion: no gliding, the row scrolls by hand.
 * Content in content/promo.ts, word for word from Ecomdy's website.
 */
/**
 * The background behind the reviews: a soft blue + turquoise light that flows through the whole section like water
 * (user, 2026-12-17: one stretch, organic, random, no visible curves, colours and movement out of sync).
 * Paper Shaders' MeshGradient (github.com/paper-design/shaders, Apache-2.0): colour spots each move along their own
 * path, bent by organic noise and a gentle swirl, so nothing repeats in a way you can follow. White spots keep most
 * of the section light so the cards stay easy to read. Same blues and cyan as Kelly's favourite tile glow.
 * Runs only while on screen; reduced motion = a still picture.
 */
// Revised (user, 2026-12-17: "messy and random, no clear purpose"): no white spots scattered through it, calmer
// distortion and swirl, bigger softer shapes, kept to one band behind the review rows: a stream of light the
// reviews ride on, in the same blues and turquoise.
// Then (same day, "shouldn't fill up the whole space"): half the spots are see-through, so the light comes as a few
// soft pools drifting along the band with white between them, not one solid wash.
// No see-through spots any more (user, 2026-12-17: they showed as white circles in the middle); the band's shape
// and fade come from the mask in Promo.module.css. Light and deeper blues and turquoises, so it still varies.
const WATER_COLORS = ["#7fb0ff", "#8fd8f5", "#6ea0ff", "#22d3ee", "#c2d8ff", "#06c4de", "#93c0ff"];
function WaterGlow() {
  const box = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={box} className={s.whyGlow} aria-hidden="true">
      <MeshGradient className={s.whyShader} colors={WATER_COLORS} distortion={0.55} swirl={0.18} grainMixer={0} grainOverlay={0}
        speed={still || !onScreen ? 0 : 0.55} scale={0.7} />
    </div>
  );
}

export function WhyEcomdy() {
  const card = (r: (typeof TESTIMONIALS)[number], copy: boolean, key: string) => (
    <li key={key + r.name} className={s.review} aria-hidden={copy || undefined}>
      <p className={s.reviewTitle}>{r.title}</p>
      <blockquote className={s.reviewQuote}>“{r.quote}”</blockquote>
      <div className={s.reviewBy}>
        {r.photo
          ? <img className={s.avatar} src={r.photo} alt="" width={44} height={44} loading="lazy" decoding="async" />
          : <span className={s.avatar} aria-hidden="true">{initials(r.name)}</span>}
        <span className={s.reviewWho}>
          <strong>{r.name}</strong>
          <span>{r.detail}</span>
        </span>
        {r.link && (
          <a className={s.source} href={r.link} target="_blank" rel="noopener noreferrer" tabIndex={copy ? -1 : undefined}
            aria-label={`${r.name}'s review on Trustpilot (opens in a new tab)`}>
            Trustpilot <ArrowUpRightIcon size={14} />
          </a>
        )}
      </div>
    </li>
  );

  // Two rows sliding opposite ways (mockup K4, user 2026-12-17). Row 2 starts three reviews later so the two rows
  // never show the same review one above the other. Each row is two copies back to back and slides one copy's
  // width, then starts over without a jump. Screen readers get the first copy of row 1 only (the rest repeats it).
  const rotated = [...TESTIMONIALS.slice(3), ...TESTIMONIALS.slice(0, 3)];
  const row = (list: typeof TESTIMONIALS, key: string, hidden: boolean, reverse = false) => (
    <ul className={[s.marquee, reverse && s.marqueeReverse].filter(Boolean).join(" ")}
      aria-label={hidden ? undefined : "Customer reviews"} aria-hidden={hidden || undefined}>
      {list.map((r) => card(r, hidden, key + "a"))}
      {list.map((r) => card(r, true, key + "b"))}
    </ul>
  );

  // Scroll entrances (user, 2026-12-17: "needs more scrolling animation"): each part plays once as it comes
  // into view. Heading parts rise one by one; the two review rows slide in from opposite sides as the glow
  // swells up behind them. (Numbers and awards have their own, see StatsRow / AwardsLine.)
  const [headRef, headIn] = useInViewOnce<HTMLDivElement>();
  const [stageRef, stageIn] = useInViewOnce<HTMLDivElement>();

  return (
    <section aria-labelledby="why" className={s.why}>
      {/* Same header as the other sections (eyebrow, H2, line of text), with HiDY floating above it (user, 2026-12-17). */}
      <div ref={headRef} className={[s.head, s.whyHead, s.rise, headIn && s.riseIn].filter(Boolean).join(" ")}>
        <BotAvatar size={72} glow className={s.whyMascot} />
        <p className={s.eyebrow}>Why Ecomdy</p>
        <h2 id="why" className={s.h2}>Why sellers choose Ecomdy</h2>
        <p className={s.sub}>The numbers, real reviews on Trustpilot, and the awards behind them.</p>
      </div>
      {/* One story (user, 2026-12-17: merged with the track record): numbers, then reviews, then awards. */}
      <StatsRow />
      {/* The light flows in one band right behind the two rows, so it always moves behind the panels. */}
      <div ref={stageRef} className={[s.whyStage, s.stageEnter, stageIn && s.stageIn].filter(Boolean).join(" ")}>
        <WaterGlow />
        <div className={s.marqueeView}>
          {row(TESTIMONIALS, "r1", false)}
          {row(rotated, "r2", true, true)}
        </div>
      </div>
      <AwardsLine />
    </section>
  );
}

/** Plays once when the element is 40% on screen (reduced motion: straight away). */
function useInViewOnce<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const el = ref.current;
    if (shown || !el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);
  return [ref, shown] as const;
}

/**
 * Ecomdy's numbers, in the big blue style with a red "+", counting up once when they come into view.
 * Part of the merged Why Ecomdy section (user, 2026-12-17): numbers, then the reviews, then the awards.
 * Figures copied word for word from ecomdymedia.com (to confirm with marketing).
 */
function StatsRow() {
  const [ref, shown] = useInViewOnce<HTMLUListElement>();
  return (
    <ul ref={ref} className={[s.stats, s.rise, shown && s.riseIn].filter(Boolean).join(" ")} aria-label="Ecomdy in numbers">
      {STATS.map((st) => (
        <li key={st.label}>
          <span className={s.statValue}><CountUp to={st.value} run={shown} /></span>
          <span className={s.statLabel}>{st.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** The TikTok awards on one line from brand blue to Ecomdy red, oldest to newest; the line draws in once. */
function AwardsLine() {
  const [ref, shown] = useInViewOnce<HTMLDivElement>();
  return (
    <div ref={ref} className={[s.track, shown && s.trackIn].filter(Boolean).join(" ")}>
      <p className={s.awardsLabel}>Recognised by TikTok</p>
      <ol className={s.awards} aria-label="Awards">
        {AWARDS.map((a) => (
          <li key={a.title} className={s.award}>
            <span className={s.awardYear}>{a.year}</span>
            <span className={s.awardDot} aria-hidden="true" />
            <span className={s.awardTitle}>{a.title}</span>
            <span className={s.awardBy}>{a.by}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** "50K+" counts 0 → 50 over 1.2 s (eased), keeps the "K", and draws the "+" in Ecomdy red. */
function CountUp({ to, run }: { to: string; run: boolean }) {
  const m = /^(\d+)(\D*?)(\+?)$/.exec(to);
  const end = m ? +m[1] : 0;
  const [n, setN] = useState(run ? end : 0);
  useEffect(() => {
    if (!run || !m) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(end); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 1200);
      setN(Math.round(end * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps -- runs once when shown
  if (!m) return <>{to}</>;
  return (
    <>
      <span aria-hidden="true">{n}{m[2]}{m[3] && <span className={s.plus}>+</span>}</span>
      <span className="sr-only">{to}</span>
    </>
  );
}
