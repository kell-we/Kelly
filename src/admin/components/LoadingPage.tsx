import { prefersReducedMotion } from "../lib/motion";
import type { Brand } from "../lib/brand";
import { BrandLogo } from "./BrandLogo";
import { WelcomeAnimation } from "./WelcomeAnimation";
import "../theme.css";
import s from "../pages/Login.module.css";

/** While the admin itself loads (first visit, refresh). Looks like the welcome after signing in. Fades in after a moment, so a fast load never flashes it. */
export function LoadingPage({ brand }: { brand: Brand }) {
  const still = prefersReducedMotion();
  return (
    <div className="admin-theme">
      <main className={s.page} aria-busy="true">
        <div className={`${s.welcome} ${s.loading}`} role="status">
          <BrandLogo brand={brand} />
          <WelcomeAnimation still={still} className={s.welcomeArt} bubbleClassName={still ? undefined : s.welcomeBubble} />
          <p className={s.loadingLine}>Loading…</p>
        </div>
      </main>
    </div>
  );
}
