import { useEffect, useRef, useState, type FormEvent } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Button, Input } from "@shared/components";
import type { Agent } from "@shared/types";
import { LoginLayout } from "../components/LoginLayout";
import { afterSignInPath, clearSignedOut, findAccount, signInAs, SignInError, useSession } from "../lib/session";
import { useSignInWelcome } from "../lib/welcome";
import { me, OVERVIEW_PATH } from "../lib/me";
import { isEmail } from "../lib/accounts";
import { prefetchOverview } from "../lib/overview";
import { prefetchActivity } from "../lib/activity";
import { assignOwners } from "../lib/store";
import { RECENT_ACTIVITY_SHORT } from "../components/RecentActivity";
import logoMark from "../assets/ecomdy-logo.png";
import illustration from "../assets/login-illustration.svg?raw";
import { WorkButton } from "../components/WorkButton";
import { usePageTitle } from "../lib/title";
import s from "./Login.module.css";

const DEMO_CODE = "123456"; // prototype only: no email is sent
const RESEND_SECONDS = 30;
const EXPIRES_MS = 10 * 60_000;
const MAX_TRIES = 5;

/** Sign in for everyone, Ecomdy staff and partners: work email, then a 6-digit code. The email decides the account type. */
export function SignIn() {
  usePageTitle("Sign in");
  const session = useSession();
  const [params] = useSearchParams();
  const next = params.get("next");
  const { phase, still, play } = useSignInWelcome();
  const [email, setEmail] = useState("");
  const [person, setPerson] = useState<Agent | null>(null); // set = step 2
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [signing, setSigning] = useState(false);
  const [wait, setWait] = useState(0);
  const [resent, setResent] = useState(false);
  const sentAt = useRef(0);
  const tries = useRef(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => { clearSignedOut(); assignOwners(); }, []);
  useEffect(() => { if (person) codeRef.current?.focus(); }, [person]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  if (!signing && session) return <Navigate to={afterSignInPath(next)} replace />;

  function sendCode() {
    sentAt.current = Date.now();
    tries.current = 0;
    setWait(RESEND_SECONDS);
    setCode("");
    setError(undefined);
  }

  async function onEmail(e: FormEvent) {
    e.preventDefault();
    if (!isEmail(email)) { setError("Enter your work email."); return; }
    setError(undefined);
    setBusy(true);
    try {
      const found = await findAccount(email);
      sendCode();
      setResent(false);
      setPerson(found);
    } catch (e) {
      setError(e instanceof SignInError ? e.message : "We couldn't check this email just now. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function onCode(e: FormEvent) {
    e.preventDefault();
    if (!person) return;
    if (code.length < 6) { setError("Enter all 6 digits."); return; }
    if (tries.current >= MAX_TRIES) { setError("Too many tries. Send a new code."); return; }
    if (Date.now() - sentAt.current > EXPIRES_MS) { setError("This code has expired. Send a new code."); return; }
    if (code !== DEMO_CODE) {
      tries.current += 1;
      const left = MAX_TRIES - tries.current;
      setError(left > 0 ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many tries. Send a new code.");
      return;
    }
    setSigning(true);
    try {
      await signInAs(person.id);
      const to = afterSignInPath(next);
      play(to, to === OVERVIEW_PATH ? Promise.all([prefetchOverview(me), prefetchActivity(me, RECENT_ACTIVITY_SHORT)]) : undefined);
    } catch (e) {
      setError(e instanceof SignInError ? e.message : "We couldn't sign you in just now. Try again.");
      setSigning(false);
    }
  }

  return (
    <LoginLayout
      panelTitle="Every customer request, in one place."
      panelLine="For the Ecomdy team and our partners."
      panelArt={illustration}
      sideMark={<SupportMark />}
      welcome={session ? { phase, name: session.firstName, logo: <EcomdyBrand />, still } : undefined}
    >
      <div key={person ? "code" : "email"} className={s.stepIn}>
        <div className={s.heading}>
          <h1>{person ? "Enter your code" : "Sign in to Support Center"}</h1>
          <p className={s.lead}>{person ? "We sent a 6-digit code to your email. It works for 10 minutes." : "We'll email you a code. No password needed."}</p>
        </div>
        {!person ? (
          <form className={s.form} onSubmit={onEmail} noValidate>
            <Input className={s.field} label="Work email" type="email" autoComplete="username" placeholder="name@company.com" value={email} error={error}
              onChange={(e) => { setEmail(e.target.value); setError(undefined); }} />
            <WorkButton type="submit" fullWidth loading={busy} loadingLabel="Checking…">Continue</WorkButton>
          </form>
        ) : (
          <form className={s.form} onSubmit={onCode} noValidate>
            <div className={s.emailRow}>
              <span className={s.emailValue} title={person.email}>{person.email}</span>
              <Button variant="link" type="button" className={s.change} onClick={() => { setPerson(null); setError(undefined); }}>Change</Button>
            </div>
            <Input ref={codeRef} className={`${s.field} ${s.code}`} label="6-digit code" inputMode="numeric" autoComplete="one-time-code" placeholder="000000"
              value={code} error={error} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(undefined); }} />
            <WorkButton type="submit" fullWidth loading={signing} loadingLabel="Signing in…">Sign in</WorkButton>
            <p className={s.resend} aria-live="polite">
              {resent && wait > 0 && <span>New code sent. </span>}
              {wait > 0 ? <span aria-live="off">Send a new code in {wait}s</span>
                : <Button variant="link" type="button" className={s.change} onClick={() => { sendCode(); setResent(true); codeRef.current?.focus(); }}>Send a new code</Button>}
            </p>
          </form>
        )}
      </div>

      <p className={s.needAccess}>Need an account? Ask an Admin.</p>

      <div className={s.demoBox} aria-label="Prototype sign-in help" role="note">
        {person ? <p>Prototype: no email is sent. Use the code <strong>{DEMO_CODE}</strong>.</p> : (
          <>
            <p>Prototype. Try one of these:</p>
            <p><strong>linh@ecomdy.example</strong> (Ecomdy Admin, Team leader)</p>
            <p><strong>minh@ecomdy.example</strong> (Ecomdy Agent)</p>
            <p><strong>hoa.nguyen@brightway.example</strong> (Partner team leader, Brightway Ads)</p>
            <p><strong>tuan.bui@novagrowth.example</strong> (Partner team leader, Nova Growth)</p>
            <p><strong>mai.tran@brightway.example</strong> (Partner, Brightway Ads)</p>
            <p>Code: <strong>{DEMO_CODE}</strong></p>
          </>
        )}
      </div>
    </LoginLayout>
  );
}

/** Neutral mark, top left of the form side: a chat icon + "Support Center". */
function SupportMark() {
  return (
    <div className={s.supportMark}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16h0A2.5 2.5 0 0 1 4 13.5z" fill="#2f2bc6" />
        <circle cx="8.5" cy="9.5" r="1.25" fill="#fff" />
        <circle cx="12" cy="9.5" r="1.25" fill="#fff" />
        <circle cx="15.5" cy="9.5" r="1.25" fill="#fff" />
      </svg>
      <span>Support Center</span>
    </div>
  );
}

/** Ecomdy's logo, only in the welcome after signing in. */
function EcomdyBrand() {
  return (
    <div className={s.brand}>
      <img className={s.brandMark} src={logoMark} alt="" />
      <span className={s.brandWord}>Ecomdy</span>
    </div>
  );
}
