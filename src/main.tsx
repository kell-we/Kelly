import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "@shared/tokens/tokens.css";
import { CustomerRoutes } from "@customer/routes";

// Preview of every shared component: a reference while building, so only in development (`npm run dev`). It is
// left out of the live site completely (not even downloaded); there /components goes to Help home.
// The admin view (Bel) loads only when someone opens /admin, so customers never download it.
const AdminRoutes = lazy(() => import("@admin/routes").then((m) => ({ default: m.AdminRoutes })));

const ComponentsPage = import.meta.env.DEV
  ? lazy(() => import("@shared/preview/ComponentsPage").then((m) => ({ default: m.ComponentsPage })))
  : null;

// App shell (owner: Kelly). One website, two views:
//   /help/*   customer view  → src/customer (Kelly)
//   /admin/*  admin view     → src/admin    (Bel)
//   /components  preview of every shared component (development only)
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route path="/" element={<Navigate to="/help" replace />} />
        <Route path="/help/*" element={<CustomerRoutes />} />
        <Route path="/admin/*" element={<Suspense fallback={null}><AdminRoutes /></Suspense>} />
        {ComponentsPage && <Route path="/components" element={<Suspense fallback={null}><ComponentsPage /></Suspense>} />}
        {/* Any other address (also /components on the live site): Help home */}
        <Route path="*" element={<Navigate to="/help" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
