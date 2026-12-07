import { Route, Routes } from "react-router-dom";
import { HelpHome } from "./pages/HelpHome";

// Customer view (owner: Kelly). Pages follow Figma page "04 · Wireframes · Customer".
// Planned: D1/D4 Help home, D2 Help by service, D3/D5 Article,
//          A/B Chat in the product, C Account blocked + appeal.
export function CustomerRoutes() {
  return (
    <Routes>
      <Route index element={<HelpHome />} />
    </Routes>
  );
}
