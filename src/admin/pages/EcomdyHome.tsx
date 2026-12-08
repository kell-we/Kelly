import { Navigate, useNavigate } from "react-router-dom";
import { UserMenu } from "../components/UserMenu";
import { ECOMDY_LOGIN_PATH, signOut, useSession } from "../lib/session";
import "../theme.css";
import s from "./Login.module.css";

/** Ecomdy Inbox: a placeholder until it's designed. Ecomdy staff land here after the A0 login. */
export function EcomdyHome() {
  const session = useSession();
  const navigate = useNavigate();
  if (!session) return <Navigate to={ECOMDY_LOGIN_PATH} replace />;
  if (session.side === "partner") return <Navigate to="/admin" replace />;

  return (
    <div className="admin-theme">
      <header className={s.staffBar}>
        <div className={s.staffLogo} role="img" aria-label="Ecomdy logo">Ecomdy logo</div>
        <UserMenu
          name={session.firstName}
          role={session.role === "admin" ? "Ecomdy admin" : "Ecomdy agent"}
          onSignOut={() => navigate(signOut(), { replace: true })}
        />
      </header>
      <main className={s.staffMain}>
        <h1>Ecomdy Inbox</h1>
        <p className={s.lead}>Coming later: escalated requests from every partner, Ecomdy's own customers, and appeals of Ecomdy's blocks.</p>
      </main>
    </div>
  );
}
