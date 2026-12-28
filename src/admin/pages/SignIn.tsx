import { useEffect, useRef, useState, type FormEvent } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Button, Input } from "@shared/components";
import { LoginLayout } from "../components/LoginLayout";
import { InlineLogo } from "../components/InlineLogo";
import { Modal } from "../components/Modal";
import {
  afterSignInPath, clearSignedOut, doorForPartner, ECOMDY_OVERVIEW_PATH, PARTNER_OVERVIEW_PATH, defaultPartnerDoor, lookUpEmail, signInEcomdy, signInPartner, SignInError, useSession,
  type PartnerDoor, type Session,
} from "../lib/session";
import { useSignInWelcome } from "../lib/welcome";
import { me } from "../lib/me";
import { prefetchOverview } from "../lib/overview";
import { prefetchActivity } from "../lib/activity";
import { runAutoEscalation } from "../lib/store";
import { RECENT_ACTIVITY_SHORT } from "../components/RecentActivity";
import logoMark from "../assets/ecomdy-logo.png";
import illustration from "../assets/login-illustration.svg?raw";
import larkIcon from "../assets/lark-icon.png";
import { WorkButton } from "../components/WorkButton";
import { usePageTitle } from "../lib/title";
import s from "./Login.module.css";

/**
 * The one admin sign-in page, at /admin (partners and Ecomdy staff). Replaces the two doors (A0, A1).
 *
 * Before anything is typed: "Sign in to Support Center", Work email + Continue, "or", Continue with Lark.
 * No logo and no Ecomdy name, so a partner's people never see Ecomdy (white label).
 *
 * Continue (step 1 → 2, same page, soft fade): the email decides who you are (lib/session lookUpEmail).
 * - A partner teammate → that partner's logo on top, the email + Change, a password field, Sign in. The "or" and Lark hide.
 * - An Ecomdy email → hint "Ecomdy staff sign in with Lark." under the field, and the Lark button is highlighted.
 * - Not found → "We can't find this email. Ask your team leader to invite you."
 * - Empty or not an email → "Enter your work email."
 * Continue with Lark: signs in a fake Ecomdy staff member (prototype), as the old Ecomdy door did.
 *
 * Signed in already → your Overview. Opened from a signed-out admin page (?next=…) → back there after signing in.
 * After signing in: the soft welcome (lib/welcome) with your side's logo.
 */
export function SignIn() {
  usePageTitle("Sign in");
  const session = useSession();
  const [params] = useSearchParams();
  const next = params.get("next");
  const { phase, still, play } = useSignInWelcome();

  const [step, setStep] = useState<"email" | "password">("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [door, setDoor] = useState<PartnerDoor | null>(null);
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [larkHint, setLarkHint] = useState(false);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState<"partner" | "lark" | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const moved = useRef(false);

  // Opened after Sign out: from now on, signed-out pages remember where you were again.
  // Also start the auto-escalation job (a server job in the real product; every admin page runs it anyway), so it's
  // done before anyone signs in and the Overview data can load during the welcome.
  useEffect(() => { clearSignedOut(); runAutoEscalation().catch(() => {}); }, []);

  // Focus follows the step: the password after Continue, the email after Change. Not on first load.
  useEffect(() => {
    if (!moved.current) return;
    (step === "password" ? passwordRef : emailRef).current?.focus();
  }, [step]);

  // Already signed in: straight to your Overview (or the page you asked for).
  // Not while signing in here (busy): the welcome plays first, then it goes there itself.
  if (!busy && session) return <Navigate to={afterSignInPath(session, next)} replace />;

  function clearMessages() {
    setEmailError(undefined);
    setFormError(undefined);
    setLarkHint(false);
  }

  async function onContinue(e: FormEvent) {
    e.preventDefault();
    clearMessages();
    setChecking(true);
    try {
      const found = await lookUpEmail(email);
      if (found.kind === "invalid") setEmailError("Enter your work email.");
      else if (found.kind === "unknown") setEmailError("We can't find this email. Ask your team leader to invite you.");
      else if (found.kind === "invited") setEmailError("Your invite hasn't been accepted yet. Open the invite email to join.");
      else if (found.kind === "ecomdy") setLarkHint(true);
      else {
        moved.current = true;
        setDoor(found.door);
        setPassword("");
        setPasswordError(undefined);
        setStep("password");
      }
    } catch {
      setFormError("We couldn't check this email just now. Try again.");
    } finally {
      setChecking(false);
    }
  }

  function onChange() {
    moved.current = true;
    setStep("email");
    setDoor(null);
    setPassword("");
    setPasswordError(undefined);
    setFormError(undefined);
  }

  /** Play the welcome; going to the Overview, load its data meanwhile, so it opens filled. */
  function welcomeTo(to: string) {
    const toOverview = to === PARTNER_OVERVIEW_PATH || to === ECOMDY_OVERVIEW_PATH;
    play(to, toOverview ? Promise.all([prefetchOverview(me), prefetchActivity(me, RECENT_ACTIVITY_SHORT)]) : undefined);
  }

  async function onSignIn(e: FormEvent) {
    e.preventDefault();
    if (!door) return;
    setFormError(undefined);
    if (!password) { setPasswordError("Enter your password."); return; }
    setBusy("partner");
    try {
      const signedIn = await signInPartner(door, email);
      welcomeTo(afterSignInPath(signedIn, next));
    } catch (err) {
      if (err instanceof SignInError) setPasswordError(err.message);
      else setFormError("We couldn't sign you in just now. Try again.");
      setBusy(null);
    }
  }

  async function onLark() {
    setFormError(undefined);
    setBusy("lark");
    try {
      const signedIn = await signInEcomdy();
      welcomeTo(afterSignInPath(signedIn, next));
    } catch {
      setFormError("We couldn't sign you in just now. Try again.");
      setBusy(null);
    }
  }

  const partnerLogo = door ? <PartnerLogo door={door} /> : null;
  const welcomeLogo = session?.side === "ecomdy" ? <EcomdyBrand /> : partnerLogo ?? <PartnerLogo door={session?.side === "partner" ? doorForPartner(session.partnerId) : defaultPartnerDoor} />;

  return (
    <LoginLayout
      panelTitle="Every customer request, in one place."
      panelLine="Your team, your rules."
      panelArt={illustration}
      sideMark={<SupportMark />}
      welcome={session ? { phase, name: (session as Session).firstName, logo: welcomeLogo, still } : undefined}
    >
      {/* Keyed by step, so each step fades in (Login.module.css .stepIn). */}
      <div key={step} className={s.stepIn}>
        {step === "password" && partnerLogo}

        <div className={s.heading}>
          <h1>Sign in to Support Center</h1>
          {step === "email" && <p className={s.lead}>Use your work email or sign in with Lark.</p>}
        </div>

        {step === "email" ? (
          <form className={s.form} onSubmit={onContinue} noValidate>
            <Input
              ref={emailRef}
              className={s.field}
              label="Work email"
              type="email"
              autoComplete="username"
              placeholder="name@company.com"
              value={email}
              error={emailError}
              hint={larkHint ? "Ecomdy staff sign in with Lark." : undefined}
              onChange={(e) => { setEmail(e.target.value); clearMessages(); }}
            />
            {formError && <p className={s.formError} role="alert">⚠ {formError}</p>}
            <WorkButton type="submit" fullWidth loading={checking} loadingLabel="Checking…">Continue</WorkButton>
          </form>
        ) : (
          <form className={s.form} onSubmit={onSignIn} noValidate>
            <div className={s.emailRow}>
              <span className={s.emailValue} title={email}>{email.trim()}</span>
              <Button variant="link" type="button" className={s.change} onClick={onChange}>Change</Button>
            </div>
            {/* For password managers: the email belongs to this password. */}
            <input type="email" name="username" autoComplete="username" value={email.trim()} readOnly hidden />
            <Input
              ref={passwordRef}
              className={s.field}
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              error={passwordError}
              onChange={(e) => { setPassword(e.target.value); setPasswordError(undefined); setFormError(undefined); }}
            />
            <Button variant="link" type="button" className={s.forgot} onClick={() => setForgotOpen(true)}>Forgot password?</Button>
            {formError && <p className={s.formError} role="alert">⚠ {formError}</p>}
            <WorkButton type="submit" fullWidth loading={busy === "partner"} loadingLabel="Signing in…">Sign in</WorkButton>
          </form>
        )}

        {step === "email" && (
          <>
            <div className={s.divider} role="separator"><span>or</span></div>
            <WorkButton
              variant="secondary"
              fullWidth
              className={larkHint ? s.larkHighlight : undefined}
              loading={busy === "lark"}
              loadingLabel="Signing in…"
              onClick={onLark}
            >
              <span className={s.withIcon}><img className={s.larkIcon} src={larkIcon} alt="" width={20} height={20} />Continue with Lark</span>
            </WorkButton>
          </>
        )}
      </div>

      <p className={s.needAccess}>Need access? Ask your team leader.</p>

      {/* Prototype only: so testers know which emails work. The only place "Ecomdy" shows before signing in. */}
      <div className={s.demoBox} aria-label="Prototype sign-in help" role="note">
        <p>Prototype · Partner: hoa.nguyen@brightway.example (Admin) or mai.tran@brightway.example (Agent), any password.</p>
        <p>Ecomdy staff: Continue with Lark.</p>
      </div>

      <Modal
        open={forgotOpen}
        title="Forgot your password?"
        onClose={() => setForgotOpen(false)}
        actions={<Button variant="secondary" onClick={() => setForgotOpen(false)}>OK</Button>}
      >
        <p>Ask your team admin to reset it. They can do it from Settings → Team.</p>
      </Modal>
    </LoginLayout>
  );
}

/** The partner's own logo (inline SVG follows --color-main), or its name in the logo box until a file is added. */
function PartnerLogo({ door }: { door: PartnerDoor }) {
  if (door.logoSvg) return <InlineLogo className={s.partnerLogo} svg={door.logoSvg.full} alt={door.logoAlt ?? "Partner logo"} />;
  if (door.logoUrl) return <img className={s.logo} src={door.logoUrl} alt={door.logoAlt ?? "Partner logo"} />;
  return <div className={s.logo} role="img" aria-label={door.logoAlt ?? "Partner logo"}>{door.logoLabel}</div>;
}

/** Neutral mark, top left of the form side: a chat icon + "Support Center". No Ecomdy name, no partner logo. */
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

/** Ecomdy's logo, only in the welcome after an Ecomdy staff member signs in (never before). */
function EcomdyBrand() {
  return (
    <div className={s.brand}>
      <img className={s.brandMark} src={logoMark} alt="" />
      <span className={s.brandWord}>Ecomdy</span>
    </div>
  );
}
