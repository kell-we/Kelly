import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { EcomdyLayout } from "./layout/EcomdyLayout";
import { BASE_PATH, INBOX_PATH, me, OLD_BASE_PATH, SIGN_IN_PATH } from "./lib/me";
import { isTeamLeader } from "./lib/owners";
import { useSession } from "./lib/session";
import { Accounts } from "./pages/Accounts";
import { Appeals } from "./pages/Appeals";
import { CommonIssues } from "./pages/CommonIssues";
import { Inbox } from "./pages/Inbox";
import { Library } from "./pages/Library";
import { Overview } from "./pages/Overview";
import { Placeholder } from "./pages/Placeholder";
import { RequestDetailRoute } from "./pages/RequestDetail";
import { Settings } from "./pages/Settings";
import { SignIn } from "./pages/SignIn";

const NotFound = () => <Placeholder title="Page not found" note="This page doesn't exist, or you can't open it. Use the menu on the left." />;

/** Common issues and Settings are Ecomdy's: for a partner the page doesn't exist. */
const EcomdyOnly = ({ children }: { children: ReactNode }) => (useSession()?.partnerId ? <NotFound /> : children);

/** Accounts: Ecomdy's Admins, and a partner's team leader for their own company. For other partner staff it doesn't exist. */
const AccountsRoute = () => (useSession()?.partnerId && !isTeamLeader(me) ? <NotFound /> : <Accounts />);

/** Links from before the address changed: the same page at its new address. */
function OldAddress() {
  const { pathname, search } = useLocation();
  return <Navigate to={`${pathname.replace(OLD_BASE_PATH, BASE_PATH)}${search}`} replace />;
}

/** Every admin page. Loaded by routes.tsx. */
export function AdminApp() {
  return (
    <Routes>
      <Route index element={<SignIn />} />
      <Route path="app" element={<EcomdyLayout />}>
        <Route index element={<Inbox key="inbox" />} />
        <Route path="overview" element={<Overview />} />
        <Route path="requests" element={<Inbox key="all" combined />} />
        <Route path="requests/:id" element={<RequestDetailRoute />} />
        <Route path="appeals" element={<Appeals />} />
        <Route path="appeals/:id" element={<RequestDetailRoute />} />
        <Route path="common-issues" element={<EcomdyOnly><CommonIssues /></EcomdyOnly>} />
        <Route path="library" element={<Library />} />
        <Route path="accounts" element={<AccountsRoute />} />
        <Route path="settings" element={<EcomdyOnly><Settings /></EcomdyOnly>} />
        {/* The old Escalated page: its requests are in the Inbox now. */}
        <Route path="escalated/*" element={<Navigate to={INBOX_PATH} replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="ecomdy/*" element={<OldAddress />} />
      {/* Old partner admin links, and anything else: the sign-in page. */}
      <Route path="*" element={<Navigate to={SIGN_IN_PATH} replace />} />
    </Routes>
  );
}
