import { useState, type FormEvent } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Button, Input } from "@shared/components";
import { LoginLayout } from "../components/LoginLayout";
import { InlineLogo } from "../components/InlineLogo";
import { Modal } from "../components/Modal";
import { defaultPartnerDoor, ECOMDY_LOGIN_PATH, ECOMDY_OVERVIEW_PATH, PARTNER_OVERVIEW_PATH, signInPartner, SignInError, useSession, type PartnerDoor } from "../lib/session";
import { useSignInWelcome } from "../lib/welcome";
import s from "./Login.module.css";

/**
 * A1 · Partner login (white label). The partner's own door: their logo, never Ecomdy's name or logo.
 * Clickable prototype: any active teammate's email at this partner + any password signs you in.
 * Layout: LoginLayout, like the Ecomdy door: the partner's own picture (inline SVG) + caption on the left (door.photo; without one,
 * the colour panel from the partner's main colour), the form on the right. No Ecomdy text, logo or Lark anywhere.
 * Logo: door.logoSvg drawn inline (follows --color-main); the sample partner is the made-up "Brightway Ads".
 * After signing in: the soft welcome (lib/welcome) with the same partner logo, then the Overview.
 * ?from=staff (only the Ecomdy door's link adds it): a "← Back" link to the Ecomdy door, top left. Without it
 * (a partner opening their own door) there's no Back link, so nothing on this page points to Ecomdy.
 */
export function PartnerLogin({ door = defaultPartnerDoor }: { door?: PartnerDoor }) {
  const session = useSession();
  const [params] = useSearchParams();
  const fromStaff = params.get("from") === "staff";
  const { phase, play } = useSignInWelcome();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  // Already signed in: go to your own Overview (the Inbox keeps its address, /admin).
  // Not while signing in here (busy): the welcome plays first, then it goes to the Overview itself.
  if (!busy && session?.side === "partner") return <Navigate to={PARTNER_OVERVIEW_PATH} replace />;
  if (session?.side === "ecomdy") return <Navigate to={ECOMDY_OVERVIEW_PATH} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!email.trim()) next.email = "Enter your email.";
    if (!password) next.password = "Enter your password.";
    setErrors(next);
    if (next.email || next.password) return;
    setBusy(true);
    try {
      await signInPartner(door, email);
      play(PARTNER_OVERVIEW_PATH);
    } catch (err) {
      if (err instanceof SignInError) setErrors({ email: err.message });
      else setErrors({ form: "We couldn't sign you in just now. Try again." });
      setBusy(false);
    }
  }

  const logo = door.logoSvg
    ? <InlineLogo className={s.partnerLogo} svg={door.logoSvg.full} alt={door.logoAlt ?? "Partner logo"} />
    : door.logoUrl
    ? <img className={s.logo} src={door.logoUrl} alt="Partner logo" />
    : <div className={s.logo} role="img" aria-label="Partner logo">{door.logoLabel}</div>;

  return (
    <LoginLayout
      panelTitle={door.photo?.title ?? "Every customer request, in one place."}
      panelLine={door.photo?.line ?? "Your team, your rules."}
      panelPhoto={door.photo ? { svg: door.photo.svg, alt: door.photo.alt } : undefined}
      welcome={session?.side === "partner" ? { phase, name: session.firstName, logo } : undefined}
      back={fromStaff ? { to: ECOMDY_LOGIN_PATH } : undefined}
    >
      {logo}

      <div className={s.heading}>
        <h1>Welcome back</h1>
        <p className={s.lead}>Sign in to your Support Center.</p>
      </div>

      <form className={s.form} onSubmit={submit} noValidate>
        <Input
          className={s.field}
          label="Email address"
          type="email"
          autoComplete="username"
          placeholder="name@company.com"
          value={email}
          error={errors.email}
          onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined, form: undefined })); }}
        />
        <Input
          className={s.field}
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          error={errors.password}
          onChange={(e) => { setPassword(e.target.value); setErrors((x) => ({ ...x, password: undefined, form: undefined })); }}
        />
        <Button variant="link" type="button" className={s.forgot} onClick={() => setForgotOpen(true)}>Forgot password?</Button>
        {errors.form && <p className={s.formError} role="alert">⚠ {errors.form}</p>}
        <Button type="submit" fullWidth loading={busy} loadingLabel="Signing in…">Sign in</Button>
      </form>

      <p className={s.small}>Authorised staff access only</p>

      {/* Prototype only: so testers know which emails work. */}
      {door.demoHint && (
        <p className={s.demo} aria-label="Prototype sign-in help">
          <span className={s.demoTag}>Prototype</span>{door.demoHint}
        </p>
      )}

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
