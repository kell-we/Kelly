import { CHAT_PATH, initialOf, type Brand } from "../lib/brand";
import s from "./BrandLogo.module.css";

/** The square mark of whoever's admin this is: a logo, a company's initial, or the neutral chat icon. The name is always next to it. */
export function BrandMark({ brand }: { brand: Brand }) {
  if (brand.logo) return <img className={s.mark} src={brand.logo} alt="" />;
  if (brand.kind === "partner") return <span className={`${s.mark} ${s.initial}`} aria-hidden="true">{initialOf(brand.name)}</span>;
  return (
    <svg className={s.mark} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d={CHAT_PATH} fill="var(--color-main)" />
      <circle cx="8.5" cy="9.5" r="1.25" fill="#fff" />
      <circle cx="12" cy="9.5" r="1.25" fill="#fff" />
      <circle cx="15.5" cy="9.5" r="1.25" fill="#fff" />
    </svg>
  );
}

/** Mark + name on one line, for the loading page and the welcome. */
export const BrandLogo = ({ brand }: { brand: Brand }) => (
  <div className={s.logo}><BrandMark brand={brand} /><span className={s.name}>{brand.name}</span></div>
);
