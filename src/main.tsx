import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "@shared/tokens/tokens.css";
import { CustomerRoutes } from "@customer/routes";
import { AdminRoutes } from "@admin/routes";

// App shell (owner: Kelly). One website, two views:
//   /help/*   customer view  → src/customer (Kelly)
//   /admin/*  admin view     → src/admin    (Bel)
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/help" replace />} />
        <Route path="/help/*" element={<CustomerRoutes />} />
        <Route path="/admin/*" element={<AdminRoutes />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
