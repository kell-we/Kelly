import { Route, Routes } from "react-router-dom";
import { AdminLayout } from "./layout/AdminLayout";
import { Inbox } from "./pages/Inbox";
import { Placeholder } from "./pages/Placeholder";
import { RequestDetailRoute } from "./pages/RequestDetail";

// Admin view (owner: Bel). Planned from the admin sitemap: Inbox with tabs (incl. Appeals),
// Request detail, Answer library, Ecomdy Escalated / Appeals tabs.
// Done: A2 Inbox, A3 Request detail (partner). Placeholders: A5 Answer library, A6 Settings.
export function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<Inbox />} />
        <Route path="requests/:id" element={<RequestDetailRoute />} />
        <Route path="library" element={<Placeholder title="Answer library" note="Answer library (A5) comes later." />} />
        <Route path="settings" element={<Placeholder title="Settings" note="Settings (A6) comes later." />} />
        <Route path="*" element={<Placeholder title="Page not found" note="This admin page doesn't exist. Use the menu on the left." />} />
      </Route>
    </Routes>
  );
}
