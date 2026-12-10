import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Button } from "@shared/components";
import { LoginLayout } from "../components/LoginLayout";
import { ECOMDY_OVERVIEW_PATH, PARTNER_OVERVIEW_PATH, signInEcomdy, useSession } from "../lib/session";
import logoMark from "../assets/ecomdy-logo.png";
import panelPicture from "../assets/login-preview.png";
import s from "./Login.module.css";

/**
 * A0 · Ecomdy staff login. Ecomdy's own door, so it shows Ecomdy's logo (partner screens never do).
 * Sign-in is Lark (Sơn: "we will provide the lark login"). Clickable prototype: "Continue with Lark" signs in a fake Ecomdy staff member.
 * Layout: LoginLayout, the same as the partner door; one button instead of the form. Ecomdy door only: the real
 * logo (the "e" mark + the word "Ecomdy") and the mascot picture filling the left panel (assets/). The partner door has neither.
 * Under the button: "Partner admin? Sign in with email" → /admin/login, so a partner who lands on this door finds theirs.
 * One way only: the partner door never links here (it stays white label).
 */
export function EcomdyLogin() {
  const session = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in: go to your own Overview.
  if (session?.side === "ecomdy") return <Navigate to={ECOMDY_OVERVIEW_PATH} replace />;
  if (session?.side === "partner") return <Navigate to={PARTNER_OVERVIEW_PATH} replace />;

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await signInEcomdy();
      navigate(ECOMDY_OVERVIEW_PATH, { replace: true });
    } catch {
      setError("We couldn't sign you in just now. Try again.");
      setBusy(false);
    }
  }

  return (
    <LoginLayout panelTitle="Every partner escalation, in one place." panelLine="Ecomdy's own customers, escalations and appeals." panelImage={panelPicture}>
      {/* The mark is decorative (alt=""); the visible word "Ecomdy" names the logo. */}
      <div className={s.brand}>
        <img className={s.brandMark} src={logoMark} alt="" />
        <span className={s.brandWord}>Ecomdy</span>
      </div>
      <div className={s.heading}>
        <h1>Welcome back</h1>
        <p className={s.lead}>Internal team only. Sign in with your Lark account.</p>
      </div>
      {error && <p className={s.formError} role="alert">⚠ {error}</p>}
      <div className={s.doorActions}>
        <Button fullWidth loading={busy} loadingLabel="Signing in…" onClick={go}>
          <span className={s.withIcon}><SignInIcon />Continue with Lark</span>
        </Button>
        <p className={s.otherDoor}>
          Partner admin? <Link to="/admin/login" className={s.otherDoorLink}>Sign in with email</Link>
        </p>
      </div>
      <p className={s.small}>Authorised staff access only</p>
    </LoginLayout>
  );
}

/** Plain sign-in icon: an arrow going into a door. Not Lark's logo (that's their brand). Decoration only. */
function SignInIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <path d="M10 17l5-5-5-5" />
      <path d="M15 12H3" />
    </svg>
  );
}
