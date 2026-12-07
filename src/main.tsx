import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "@shared/tokens/tokens.css";
import { CustomerRoutes } from "@customer/routes";
import { AdminRoutes } from "@admin/routes";
import { ComponentsPage } from "@shared/preview/ComponentsPage";

// App shell (owner: Kelly). One website, two views:
//   /help/*   customer view  → src/customer (Kelly)
//   /admin/*  admin view     → src/admin    (Bel)
//   /components  preview of every shared component (dev reference)
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/help" replace />} />
        <Route path="/help/*" element={<CustomerRoutes />} />
        <Route path="/admin/*" element={<AdminRoutes />} />
        <Route path="/components" element={<ComponentsPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
