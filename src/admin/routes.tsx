import { Route, Routes } from "react-router-dom";
import { Inbox } from "./pages/Inbox";

// Admin view (owner: Bel). Planned from the admin sitemap: Inbox with tabs (incl. Appeals),
// Request detail, Answer library, Ecomdy Escalated / Appeals tabs.
export function AdminRoutes() {
  return (
    <Routes>
      <Route index element={<Inbox />} />
    </Routes>
  );
}
