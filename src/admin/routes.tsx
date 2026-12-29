import { Navigate, Route, Routes } from "react-router-dom";
import { EcomdyLayout } from "./layout/EcomdyLayout";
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

export function AdminRoutes() {
  return (
    <Routes>
      <Route index element={<SignIn />} />
      <Route path="ecomdy" element={<EcomdyLayout />}>
        <Route index element={<Inbox key="inbox" />} />
        <Route path="overview" element={<Overview />} />
        <Route path="requests" element={<Inbox key="all" combined />} />
        <Route path="requests/:id" element={<RequestDetailRoute />} />
        <Route path="appeals" element={<Appeals />} />
        <Route path="appeals/:id" element={<RequestDetailRoute />} />
        <Route path="common-issues" element={<CommonIssues />} />
        <Route path="library" element={<Library />} />
        <Route path="accounts" element={<Accounts />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Placeholder title="Page not found" note="This page doesn't exist. Use the menu on the left." />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
