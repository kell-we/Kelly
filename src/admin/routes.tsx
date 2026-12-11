import { Route, Routes } from "react-router-dom";
import { AdminLayout } from "./layout/AdminLayout";
import { EcomdyLayout } from "./layout/EcomdyLayout";
import { EcomdyLogin } from "./pages/EcomdyLogin";
import { Appeals } from "./pages/Appeals";
import { CommonIssues } from "./pages/CommonIssues";
import { Escalated } from "./pages/Escalated";
import { Inbox } from "./pages/Inbox";
import { Library } from "./pages/Library";
import { Overview } from "./pages/Overview";
import { PartnerLogin } from "./pages/PartnerLogin";
import { Placeholder } from "./pages/Placeholder";
import { RequestDetailRoute } from "./pages/RequestDetail";
import { Settings } from "./pages/Settings";

// Admin view (owner: Bel). Planned from the admin sitemap: Inbox with tabs (incl. Appeals),
// Request detail, Chatbot knowledge, Ecomdy Escalated / Appeals tabs.
// Done: A0/A1 logins, A2 Inbox, A3 Request detail, A4 Appeal, A5 Chatbot knowledge, A6 Settings (partner), A7d Ecomdy Inbox, A7a/A7b Escalated, A7e Appeals, A7c Common issues, Ecomdy Chatbot knowledge + Settings.
export function AdminRoutes() {
  return (
    <Routes>
      {/* Two doors, same admin view (Sơn's decision). Partners never see Ecomdy's name. */}
      <Route path="login" element={<PartnerLogin />} />
      <Route path="ecomdy-login" element={<EcomdyLogin />} />
      {/* Ecomdy staff (sitemap v2). every page is real (the partner Chatbot knowledge and Settings are reused with Ecomdy's data). */}
      <Route path="ecomdy" element={<EcomdyLayout />}>
        <Route index element={<Inbox />} />
        <Route path="overview" element={<Overview />} />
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
        <Route index element={<Inbox />} />
        <Route path="overview" element={<Overview />} />
        <Route path="requests/:id" element={<RequestDetailRoute />} />
        <Route path="library" element={<Library />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Placeholder title="Page not found" note="This admin page doesn't exist. Use the menu on the left." />} />
      </Route>
    </Routes>
  );
}
