import { useEffect, useRef, useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Button, Input } from "@shared/components";
import { useChat } from "../chat/ChatContext";
import { DEMO_ACCOUNTS, DEMO_CODE, useSession } from "../auth/session";
import { HistoryIcon, InboxIcon, LogInIcon, UserCheckIcon } from "../components/Icons";
import s from "./SignInPage.module.css";

type LarkStatus = "idle" | "working" | "not_connected" | "error";
type CodeStep = "email" | "sending" | "code" | "checking";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Website sign-in. Two ways, one per kind of user:
 * - Customers with an account: email + one-time code. TO CONFIRM with the supervisor (skill file section 5):
 *   most advertisers don't have Lark, so the proposal is a one-time email code for customers.
 * - Support team: Lark (confirmed: staff sign in with Lark to use the admin view).
 * Customers never have to sign in to get help; sign-in is on the website only, never in the product chat.
 * PREVIEW: customer sign-in works with the demo accounts and code in auth/session.tsx (no email is sent).
 * After sign-in: customer → ?next= page or /help/account. Team → /admin once Lark is connected (TO CONFIRM).
 */
export function SignInPage() {
  const chat = useChat();
  const session = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Only go back to pages on this site.
  const nextRaw = params.get("next") ?? "";
  const next = nextRaw.startsWith("/help") ? nextRaw : "/help/account";
  const [lark, setLark] = useState<LarkStatus>("idle");
  const [step, setStep] = useState<CodeStep>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [codeError, setCodeError] = useState<string>();
  const emailRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => { document.title = "Sign in · Support Center"; }, []);
  useEffect(() => { if (step === "code") codeRef.current?.focus(); }, [step]);

  // Placeholders until the backend connects email codes and Lark.
  function sendCode(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) {
      setEmailError("Enter an email like name@company.com");
      emailRef.current?.focus();
      return;
    }
    setEmailError(undefined);
    setStep("sending");
    setTimeout(() => setStep("code"), 700); // placeholder: the real backend emails the code
  }
  function checkCode(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) {
      setCodeError("Enter the 6-digit code from the email");
      codeRef.current?.focus();
      return;
    }
    setCodeError(undefined);
    setStep("checking");
    session.signIn(email, code).then((result) => {
      if (result === "ok") { navigate(next, { replace: true }); return; }
      // TO CONFIRM: saying "no account" tells strangers which emails are customers. The backend may prefer
      // one message for both cases ("That code isn't right, or there's no account for this email").
      setCodeError(result === "no_account"
        ? "There's no Ecomdy account for this email. Use a different email, or chat with us without signing in."
        : "That code isn't right. Check the email and try again.");
      setStep("code");
      codeRef.current?.focus();
    });
  }
  function signInWithLark() {
    setLark("working");
    setTimeout(() => setLark("not_connected"), 800);
  }

  // Already signed in: go straight to the account page.
  if (session.customer) return <Navigate to={next} replace />;

  return (
    <div className={s.page}>
      <div className={s.card}>
        {/* Left: what signing in gives you */}
        <section className={s.brand} aria-labelledby="why-sign-in">
          <h2 id="why-sign-in" className={s.brandTitle}>All your help, in one place</h2>
          <ul className={s.benefits}>
            <li>
              <span className={s.benefitIcon}><HistoryIcon size={18} /></span>
              <span><strong>Past chats</strong>Pick up any conversation where you left off.</span>
            </li>
            <li>
              <span className={s.benefitIcon}><InboxIcon size={18} /></span>
              <span><strong>Your requests</strong>See the status of everything you've asked us.</span>
            </li>
            <li>
              <span className={s.benefitIcon}><UserCheckIcon size={18} /></span>
              <span><strong>Cases with the team</strong>Follow the ones a team member is handling for you.</span>
            </li>
          </ul>

          {/* Sample of the signed-in view. Illustration only, not real data. */}
          <div className={s.preview} aria-hidden="true">
            <span className={s.previewLabel}>Your requests</span>
            <span className={s.previewRow}>
              <span><span className={s.previewTitle}>Top-up not showing</span><span className={s.previewMeta}>Linh replied · 10 min ago</span></span>
              <span className={`${s.badge} ${s.waiting}`}>Waiting for you</span>
            </span>
            <span className={s.previewRow}>
              <span><span className={s.previewTitle}>Ad account under review</span><span className={s.previewMeta}>Yesterday</span></span>
              <span className={`${s.badge} ${s.solved}`}>Solved</span>
            </span>
          </div>
        </section>

        {/* Right: sign in */}
        <section className={s.form} aria-labelledby="sign-in-title">
          <h1 id="sign-in-title" className={s.h1}>Welcome back</h1>

          {step === "email" || step === "sending" ? (
            <form onSubmit={sendCode} noValidate className={s.codeForm}>
              <p className={s.lead}>Sign in with the email you use for your Ecomdy account. We'll email you a code.</p>
              <Input
                ref={emailRef}
                label="Email"
                type="email"
                autoComplete="email"
                placeholder="name@company.com"
                value={email}
                error={emailError}
                onChange={(e) => { setEmail(e.target.value); if (emailError) setEmailError(undefined); }}
              />
              <Button type="submit" fullWidth className={s.big} loading={step === "sending"} loadingLabel="Sending code…">
                Email me a sign-in code
              </Button>
            </form>
          ) : (
            <form onSubmit={checkCode} noValidate className={s.codeForm}>
              <p className={s.lead}>
                We sent a 6-digit code to <strong className={s.email}>{email}</strong>. It works for 10 minutes.
              </p>
              <Input
                ref={codeRef}
                label="Sign-in code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                value={code}
                error={codeError}
                onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); if (codeError) setCodeError(undefined); }}
              />
              <Button type="submit" fullWidth className={s.big} loading={step === "checking"} loadingLabel="Checking…">
                Sign in
              </Button>
              <p className={s.codeLinks}>
                <Button variant="link" onClick={() => { setStep("sending"); setTimeout(() => setStep("code"), 700); }}>Send a new code</Button>
                <Button variant="link" onClick={() => { setStep("email"); setCode(""); setCodeError(undefined); }}>Use a different email</Button>
              </p>
            </form>
          )}

          <div className={s.or}><span>Support team</span></div>

          <Button variant="secondary" fullWidth className={s.big} onClick={signInWithLark} loading={lark === "working"} loadingLabel="Opening Lark…">
            <LogInIcon size={18} /> Continue with Lark
          </Button>
          {lark === "not_connected" && (
            <p className={s.notice} role="status">
              Lark sign-in isn't connected in this preview yet. The backend team will connect it.
            </p>
          )}
          {lark === "error" && (
            <p className={s.error} role="alert">⚠ Couldn't reach Lark. Check your connection and try again.</p>
          )}

          {/* PREVIEW ONLY: remove when the backend sends real codes. */}
          <details className={s.demo}>
            <summary>Preview: demo accounts</summary>
            <p>No email is sent in this preview. Use one of these emails and the code <strong>{DEMO_CODE}</strong>.</p>
            <ul>
              {DEMO_ACCOUNTS.map((a) => (
                <li key={a.email}>
                  <button type="button" className={s.demoEmail} onClick={() => { setEmail(a.email); setEmailError(undefined); setStep("email"); }}>
                    {a.email}
                  </button>
                  <span>{a.note}</span>
                </li>
              ))}
            </ul>
          </details>

          <p className={s.hint}>
            No account? You don't need one to get help.{" "}
            <Button variant="link" className={s.inlineLink} onClick={() => chat.open()}>Chat with us</Button>
          </p>
        </section>
      </div>
    </div>
  );
}
