import { Link } from "react-router-dom";
import s from "./Footer.module.css";

/**
 * Site footer: the standard Ecomdy footer, copied exactly from Ecomdy Market Tools (market-tool.ecomdymedia.com,
 * 2026-12-11; supervisor: "the footer has to be the exact same, standardised"). Same text, links, icons, sizes
 * and breakpoints; light colours instead of their dark background (user, 2026-12-11). Only the product column ("Support Center" instead of "Market Tools") names this
 * site; the "free product" line is left out (user, 2026-12-11). Keep it in step with that footer; change it there first.
 */
const UTM = "utm_source=support-center&utm_medium=footer";
const ECOMDY = "https://ecomdymedia.com";

const RESOURCES = [
  { label: "Blog", href: `${ECOMDY}/blog?${UTM}` },
  { label: "Guideline - Help Center", href: `https://docs.ecomdymedia.com/?${UTM}` },
  { label: "Partnership", href: `${ECOMDY}/strategic-partner?${UTM}` },
  { label: "Open an ad account", href: `https://tiktok.ecomdymedia.com/register?${UTM}` },
];
const COMPANY = [
  { label: "Ecomdy Media", href: `${ECOMDY}/?${UTM}` },
  { label: "About Ecomdy", href: `${ECOMDY}/company-about-us?${UTM}` },
  { label: "Terms and Policy", href: `${ECOMDY}/terms-policy?${UTM}` },
];
/* This site's own column (Market Tools has "Tools" and "Skills" here). */
const PRODUCT = [
  { label: "Topics", to: "/help#topics" },
  { label: "All articles", to: "/help/articles" },
];

/* Official brand logos (glyphs from Simple Icons, CC0) in each brand's own colour. */
const SOCIAL = [
  { label: "Facebook", href: "https://www.facebook.com/EcomdyMedia", fill: "#0866FF", d: "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z" },
  { label: "Instagram", href: "https://www.instagram.com/ecomdymedia/", fill: "url(#foot-ig)", d: "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/ecomdy/", fill: "#0A66C2", d: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" },
  { label: "YouTube", href: "https://www.youtube.com/@ecomdymediaglobal", fill: "#FF0000", d: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" },
];

/* Contact icons: red line icons, 1.75 stroke */
const ContactIcon = ({ d }: { d: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={s.contactIcon}>
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
  </svg>
);
const MAIL = "M3 6h18v12H3zM3 7l9 6.5L21 7";
const HOME = "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10";
const PIN = "M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4z";

/* "ECOMDY" logo: red mark + wordmark text (same as the Market Tools footer) */
function EcomdyLogo() {
  return (
    <span className={s.logo}>
      <svg viewBox="0 0 84 84" width="28" height="28" fill="none" aria-hidden="true" focusable="false">
        <path fill="var(--foot-red)" d="M82.4856 48.7122C82.1656 47.2522 81.4656 45.9022 80.4556 44.8122C79.4356 43.7222 78.1456 42.9221 76.7156 42.4921C75.2856 42.0721 73.7656 42.0422 72.3156 42.4022C70.8656 42.7722 69.5456 43.5222 68.4856 44.5722C67.4656 45.5822 66.7356 46.8521 66.3556 48.2421C65.0356 53.2921 62.1756 57.8022 58.1756 61.1522C54.1756 64.5022 49.2356 66.5322 44.0356 66.9522C38.8356 67.3722 33.6256 66.1622 29.1456 63.5022C24.6556 60.8322 21.1156 56.8422 18.9956 52.0722C16.8756 47.3022 16.2956 41.9921 17.3356 36.8722C18.3656 31.7522 20.9656 27.0922 24.7656 23.5122C28.5656 19.9422 33.3856 17.6322 38.5556 16.9222C43.7256 16.2022 48.9856 17.1121 53.6156 19.5221V18.9222C53.5756 18.1422 53.5956 17.3522 53.6756 16.5722C53.8156 15.2522 54.1656 13.9622 54.7356 12.7522C55.5756 11.0222 56.8156 9.52216 58.3556 8.38216C59.8956 7.23216 61.6856 6.47215 63.5756 6.15215H63.7356C56.2556 1.58215 47.5356 -0.527829 38.7856 0.112171C30.0456 0.762171 21.7256 4.13216 15.0056 9.76217C8.28561 15.3922 3.49561 22.9822 1.31561 31.4722C-0.864393 39.9622 -0.324415 48.9222 2.85558 57.0922C6.03558 65.2622 11.7056 72.2222 19.0556 77.0022C26.4056 81.7822 35.0656 84.1321 43.8256 83.7321C52.5856 83.3221 60.9956 80.1822 67.8656 74.7522C74.7456 69.3121 79.7356 61.8521 82.1556 53.4321C82.7156 51.9221 82.8356 50.2822 82.4856 48.7022V48.7122Z" />
        <path fill="var(--foot-red)" d="M71.7054 12.2922C73.2354 13.8222 74.1754 15.9222 74.1754 18.2522C74.1754 21.5722 72.2554 24.4422 69.4654 25.8222C68.7654 26.1722 67.8154 26.4522 66.7754 26.5622C65.5254 26.7022 63.7554 26.4322 62.1954 26.7222C60.4154 27.0522 58.7954 27.8022 57.4454 28.8922C55.8154 30.2222 54.6654 31.8822 54.0054 34.1222C53.1754 36.9122 54.0653 39.9122 54.1053 41.7722C54.1353 43.2522 53.9554 44.7722 53.4754 46.0822C51.7654 50.7022 47.3253 54.0022 42.1053 54.0022C38.7553 54.0022 35.7354 52.6422 33.5354 50.4522C31.3454 48.2622 29.9854 45.2322 29.9854 41.8822C29.9854 36.6722 33.2754 32.2222 37.9054 30.5122C39.2154 30.0322 40.7354 29.8422 42.2154 29.8822C44.0654 29.9222 47.0754 30.8121 49.8654 29.9821C52.1054 29.3121 53.7654 28.1721 55.0954 26.5421C56.1854 25.2021 56.9354 23.5722 57.2654 21.7922C57.5554 20.2322 57.2854 18.4622 57.4254 17.2122C57.5354 16.1722 57.8153 15.2222 58.1653 14.5222C59.5453 11.7322 62.4154 9.81216 65.7354 9.81216C68.0654 9.81216 70.1754 10.7522 71.6954 12.2822L71.7054 12.2922Z" />
      </svg>
      <span className={s.wordmark}>ECOMDY</span>
    </span>
  );
}

export function Footer() {
  return (
    <footer className={s.footer}>
      <div className={s.inner}>
        <div className={s.grid}>
          <div className={s.wide}>
            <Link to="/help" className={s.logoLink} aria-label="Ecomdy Support Center"><EcomdyLogo /></Link>
            <p className={s.tagline}>Ecomdy Media - the best official TikTok agency for e-commerce</p>
            <p className={s.award}>Innovation in Agency, TikTok Partner Innovation Awards 2026</p>
            <div className={s.social}>
              {SOCIAL.map((x) => (
                <a key={x.label} href={x.href} target="_blank" rel="noopener noreferrer" aria-label={x.label}>
                  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    {x.label === "Instagram" && (
                      <defs>
                        <linearGradient id="foot-ig" x1="0" y1="1" x2="1" y2="0">
                          <stop offset="0" stopColor="#FEDA75" /><stop offset="0.3" stopColor="#FA7E1E" />
                          <stop offset="0.55" stopColor="#D62976" /><stop offset="0.8" stopColor="#962FBF" /><stop offset="1" stopColor="#4F5BD5" />
                        </linearGradient>
                      </defs>
                    )}
                    <path d={x.d} fill={x.fill} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          <div className={`${s.col} ${s.wide}`}>
            <h2 className={s.head}>Contact</h2>
            <div className={s.contact}>
              <div className={s.row}>
                <ContactIcon d={MAIL} />
                <div className={s.rowText}>Email: <a href="mailto:support@ecomdymedia.com">support@ecomdymedia.com</a></div>
              </div>
              <div className={s.row}>
                <ContactIcon d={HOME} />
                <div className={s.rowText}><div className={s.label}>Headquarters</div>55 Le Quang Hoa, Da Nang, Vietnam</div>
              </div>
              <div className={s.row}>
                <ContactIcon d={PIN} />
                <div className={s.rowText}>
                  <div className={s.label}>Offices</div>
                  <div><span className={s.place}>Singapore:</span> 3 Coleman Street #03-24, Peninsula Shopping Complex, Singapore 179804</div>
                  <div><span className={s.place}>USA:</span> 102 E Healey St #317, Champaign, IL 61820, USA</div>
                  <div><span className={s.place}>Pakistan:</span> Mehdi Tower, Shahrah-e-Faisal Road, Karachi, Pakistan</div>
                </div>
              </div>
            </div>
          </div>

          <div className={s.col}>
            <h2 className={s.head}>Resources</h2>
            <div className={s.links}>
              {RESOURCES.map((x) => <a key={x.label} href={x.href} target="_blank" rel="noopener noreferrer">{x.label}</a>)}
            </div>
          </div>
          <div className={s.col}>
            <h2 className={s.head}>Company</h2>
            <div className={s.links}>
              {COMPANY.map((x) => <a key={x.label} href={x.href} target="_blank" rel="noopener noreferrer">{x.label}</a>)}
            </div>
          </div>
          <div className={`${s.col} ${s.wide}`}>
            <h2 className={s.head}>Support Center</h2>
            <div className={s.links}>
              {PRODUCT.map((x) => <Link key={x.label} to={x.to}>{x.label}</Link>)}
            </div>
          </div>
        </div>

        <div className={s.bottom}>
          <span>© {new Date().getFullYear()} Ecomdy Joint Stock Company. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
