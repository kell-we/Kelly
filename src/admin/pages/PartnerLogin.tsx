import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Button, Input } from "@shared/components";
import { Modal } from "../components/Modal";
import { defaultPartnerDoor, ECOMDY_HOME_PATH, signInPartner, SignInError, useSession, type PartnerDoor } from "../lib/session";
import "../theme.css";
import s from "./Login.module.css";

/**
 * A1 · Partner login (white label). The partner's own door: their logo, never Ecomdy's name or logo.
 * Clickable prototype: any active teammate's email at this partner + any password signs you in.
 */
export function PartnerLogin({ door = defaultPartnerDoor }: { door?: PartnerDoor }) {
  const session = useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  // Already signed in: go to your own Inbox.
  if (session?.side === "partner") return <Navigate to="/admin" replace />;
  if (session?.side === "ecomdy") return <Navigate to={ECOMDY_HOME_PATH} replace />;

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
      navigate("/admin", { replace: true });
    } catch (err) {
      if (err instanceof SignInError) setErrors({ email: err.message });
      else setErrors({ form: "We couldn't sign you in just now. Try again." });
      setBusy(false);
    }
  }

  return (
    <div className="admin-theme">
      <main className={s.page}>
        <div className={s.card}>
          {door.logoUrl
            ? <img className={s.logo} src={door.logoUrl} alt="Partner logo" />
            : <div className={s.logo} role="img" aria-label="Partner logo">{door.logoLabel}</div>}

          <div className={s.heading}>
            <h1>Welcome back</h1>
            <p className={s.lead}>Sign in to answer your customers' requests.</p>
          </div>

          <form className={s.form} onSubmit={submit} noValidate>
            <Input
              label="Email"
              type="email"
              autoComplete="username"
              value={email}
              error={errors.email}
              onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined, form: undefined })); }}
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              error={errors.password}
              onChange={(e) => { setPassword(e.target.value); setErrors((x) => ({ ...x, password: undefined, form: undefined })); }}
            />
            {errors.form && <p className={s.formError} role="alert">⚠ {errors.form}</p>}
            <Button type="submit" fullWidth loading={busy} loadingLabel="Signing in…">Sign in</Button>
            <Button variant="link" type="button" className={s.forgot} onClick={() => setForgotOpen(true)}>Forgot password?</Button>
          </form>

          {/* Prototype only: so testers know which emails work. */}
          {door.demoHint && (
            <aside className={s.demo} aria-label="Prototype sign-in help">
              <span className="admin-label">Prototype</span>
              <p>{door.demoHint}</p>
            </aside>
          )}
        </div>

        <Modal
          open={forgotOpen}
          title="Forgot your password?"
          onClose={() => setForgotOpen(false)}
          actions={<Button variant="secondary" onClick={() => setForgotOpen(false)}>OK</Button>}
        >
          <p>Ask your team admin to reset it. They can do it from Settings → Team.</p>
        </Modal>
      </main>
    </div>
  );
}
