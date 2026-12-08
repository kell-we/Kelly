import { Route, Routes } from "react-router-dom";
import { AdminLayout } from "./layout/AdminLayout";
import { EcomdyLayout } from "./layout/EcomdyLayout";
import { EcomdyLogin } from "./pages/EcomdyLogin";
import { Inbox } from "./pages/Inbox";
import { Library } from "./pages/Library";
import { PartnerLogin } from "./pages/PartnerLogin";
import { Placeholder } from "./pages/Placeholder";
import { RequestDetailRoute } from "./pages/RequestDetail";
import { Settings } from "./pages/Settings";

// Admin view (owner: Bel). Planned from the admin sitemap: Inbox with tabs (incl. Appeals),
// Request detail, Answer library, Ecomdy Escalated / Appeals tabs.
// Done: A0/A1 logins, A2 Inbox, A3 Request detail, A4 Appeal, A5 Answer library, A6 Settings (partner), A7d Ecomdy Inbox.
export function AdminRoutes() {
  return (
    <Routes>
      {/* Two doors, same admin view (Sơn's decision). Partners never see Ecomdy's name. */}
      <Route path="login" element={<PartnerLogin />} />
      <Route path="ecomdy-login" element={<EcomdyLogin />} />
      {/* Ecomdy staff (sitemap v2). A7d Ecomdy Inbox is real; the rest come later. */}
      <Route path="ecomdy" element={<EcomdyLayout />}>
        <Route index element={<Inbox />} />
        <Route path="requests/:id" element={<RequestDetailRoute />} />
        <Route path="escalated" element={<Placeholder title="Escalated" note="Partner requests escalated to Ecomdy (A7a) come later." />} />
        <Route path="appeals" element={<Placeholder title="Appeals" note="Appeals of Ecomdy's blocks, partner customers included (A7e), come later." />} />
        <Route path="common-issues" element={<Placeholder title="Common issues" note="Common issues come later." />} />
        <Route path="library" element={<Placeholder title="Answer library" note="Ecomdy's answer library comes later." />} />
        <Route path="settings" element={<Placeholder title="Settings" note="Ecomdy settings come later." />} />
        <Route path="*" element={<Placeholder title="Page not found" note="This page doesn't exist. Use the menu on the left." />} />
      </Route>
      <Route element={<AdminLayout />}>
        <Route index element={<Inbox />} />
        <Route path="requests/:id" element={<RequestDetailRoute />} />
        <Route path="library" element={<Library />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Placeholder title="Page not found" note="This admin page doesn't exist. Use the menu on the left." />} />
      </Route>
    </Routes>
  );
}
