import { Navigate, Route, Routes } from "react-router-dom";
import { AdminLayout } from "./layout/AdminLayout";
import { EcomdyLayout } from "./layout/EcomdyLayout";
import { Appeals } from "./pages/Appeals";
import { CommonIssues } from "./pages/CommonIssues";
import { Escalated } from "./pages/Escalated";
import { Inbox } from "./pages/Inbox";
import { Library } from "./pages/Library";
import { Overview } from "./pages/Overview";
import { Placeholder } from "./pages/Placeholder";
import { RequestDetailRoute } from "./pages/RequestDetail";
import { Settings } from "./pages/Settings";
import { SignIn } from "./pages/SignIn";

// Admin view (owner: Bel). Planned from the admin sitemap: Inbox with tabs (incl. Appeals),
// Request detail, Chatbot knowledge, Ecomdy Escalated / Appeals tabs.
// Done: one sign-in page (/admin; replaces the A0/A1 doors), A2 Inbox, A3 Request detail, A4 Appeal, A5 Chatbot knowledge, A6 Settings (partner), A7d Ecomdy Inbox, A7a/A7b Escalated, A7e Appeals, A7c Common issues, Ecomdy Chatbot knowledge + Settings.
export function AdminRoutes() {
  return (
    <Routes>
      {/* One sign-in page for partners and Ecomdy staff. Before an email is typed it shows no logo and no Ecomdy name. */}
      <Route index element={<SignIn />} />
      {/* Old links to the two doors still work. */}
      <Route path="login" element={<Navigate to="/admin" replace />} />
      <Route path="ecomdy-login" element={<Navigate to="/admin" replace />} />
      {/* Ecomdy staff (sitemap v2). every page is real (the partner Chatbot knowledge and Settings are reused with Ecomdy's data). */}
      <Route path="ecomdy" element={<EcomdyLayout />}>
        <Route index element={<Inbox key="inbox" />} />
        <Route path="overview" element={<Overview />} />
        {/* Inbox + Escalated + Appeals in one list: what the Overview's numbers open. */}
        <Route path="requests" element={<Inbox key="all" combined />} />
        <Route path="requests/:id" element={<RequestDetailRoute />} />
        <Route path="escalated" element={<Escalated />} />
        <Route path="escalated/:id" element={<RequestDetailRoute />} />
        <Route path="appeals" element={<Appeals />} />
        <Route path="appeals/:id" element={<RequestDetailRoute />} />
        <Route path="common-issues" element={<CommonIssues />} />
        <Route path="library" element={<Library />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Placeholder title="Page not found" note="This page doesn't exist. Use the menu on the left." />} />
      </Route>
      <Route element={<AdminLayout />}>
        {/* /admin is the sign-in page, so the partner Inbox has its own address. */}
        <Route path="inbox" element={<Inbox />} />
        <Route path="overview" element={<Overview />} />
        <Route path="requests/:id" element={<RequestDetailRoute />} />
        <Route path="library" element={<Library />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Placeholder title="Page not found" note="This admin page doesn't exist. Use the menu on the left." />} />
      </Route>
    </Routes>
  );
}
