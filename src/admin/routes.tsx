import { Route, Routes } from "react-router-dom";
import { AdminLayout } from "./layout/AdminLayout";
import { EcomdyHome } from "./pages/EcomdyHome";
import { EcomdyLogin } from "./pages/EcomdyLogin";
import { Inbox } from "./pages/Inbox";
import { Library } from "./pages/Library";
import { PartnerLogin } from "./pages/PartnerLogin";
import { Placeholder } from "./pages/Placeholder";
import { RequestDetailRoute } from "./pages/RequestDetail";
import { Settings } from "./pages/Settings";

// Admin view (owner: Bel). Planned from the admin sitemap: Inbox with tabs (incl. Appeals),
// Request detail, Answer library, Ecomdy Escalated / Appeals tabs.
// Done: A2 Inbox, A3 Request detail, A4 Appeal, A5 Answer library, A6 Settings (partner).
export function AdminRoutes() {
  return (
    <Routes>
      {/* Two doors, same admin view (Sơn's decision). Partners never see Ecomdy's name. */}
      <Route path="login" element={<PartnerLogin />} />
      <Route path="ecomdy-login" element={<EcomdyLogin />} />
      <Route path="ecomdy" element={<EcomdyHome />} />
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
