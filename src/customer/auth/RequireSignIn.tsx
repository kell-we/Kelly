import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useSession } from "./session";

/** Pages only for signed-in customers. Signed out → sign-in page, then straight back here. */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const { customer } = useSession();
  const location = useLocation();
  if (!customer) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/help/sign-in?next=${next}`} replace />;
  }
  return <>{children}</>;
}
