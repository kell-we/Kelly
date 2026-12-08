import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Button } from "@shared/components";
import { LoginLayout } from "../components/LoginLayout";
import { ECOMDY_HOME_PATH, signInEcomdy, useSession } from "../lib/session";
import s from "./Login.module.css";

/**
 * A0 · Ecomdy staff login. Ecomdy's own door, so it shows Ecomdy's logo (partner screens never do).
 * Sign-in is Lark (Sơn: "we will provide the lark login"). Clickable prototype: "Continue with Lark" signs in a fake Ecomdy staff member.
 * Layout: LoginLayout, the same as the partner door, in Ecomdy's main colour; one button instead of the form.
 */
export function EcomdyLogin() {
  const session = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (session?.side === "ecomdy") return <Navigate to={ECOMDY_HOME_PATH} replace />;
  if (session?.side === "partner") return <Navigate to="/admin" replace />;

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await signInEcomdy();
      navigate(ECOMDY_HOME_PATH, { replace: true });
    } catch {
      setError("We couldn't sign you in just now. Try again.");
      setBusy(false);
    }
  }

  return (
    <LoginLayout panelTitle="Every partner escalation, in one place." panelLine="Ecomdy's own customers, escalations and appeals.">
      {/* Light box until the real Ecomdy logo file is added. */}
      <div className={s.logo} role="img" aria-label="Ecomdy logo">Ecomdy logo</div>
      <div className={s.heading}>
        <h1>Welcome back</h1>
        <p className={s.lead}>Internal team only. Sign in with your Lark account.</p>
      </div>
      {error && <p className={s.formError} role="alert">⚠ {error}</p>}
      <Button fullWidth loading={busy} loadingLabel="Signing in…" onClick={go}>Continue with Lark</Button>
      <p className={s.small}>Authorised staff access only</p>
    </LoginLayout>
  );
}
