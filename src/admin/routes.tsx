import { lazy, Suspense } from "react";
import { LoadingPage } from "./components/LoadingPage";
import { brandOf, useBrandTab } from "./lib/brand";
import { useSession } from "./lib/sessionStore";

const AdminApp = lazy(() => import("./AdminApp").then((m) => ({ default: m.AdminApp })));

/** The way in to the admin: small, so the right name and icon show at once while the pages (AdminApp) load. */
export function AdminRoutes() {
  const brand = brandOf(useSession());
  useBrandTab(brand);
  return <Suspense fallback={<LoadingPage brand={brand} />}><AdminApp /></Suspense>;
}
