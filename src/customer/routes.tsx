import { Route, Routes } from "react-router-dom";
import { SiteLayout } from "./layout/SiteLayout";
import { HelpHome } from "./pages/HelpHome";
import { ServicePage } from "./pages/ServicePage";
import { ArticlePage } from "./pages/ArticlePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { SignInPage } from "./pages/SignInPage";
import { AccountPage } from "./pages/AccountPage";
import { ConversationPage } from "./pages/ConversationPage";
import { RequireSignIn } from "./auth/RequireSignIn";

// Customer view (owner: Kelly). Pages follow Figma page "04 · Wireframes · Customer".
// Done: D1/D4 Help home, D2 Help by service, D3/D5 Article.
// Next: A/B Chat in the product (replaces the placeholder chat panel), C Account blocked + appeal.
export function CustomerRoutes() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HelpHome />} />
        <Route path="services/:slug" element={<ServicePage />} />
        <Route path="articles" element={<ServicePage all />} />
        <Route path="articles/:slug" element={<ArticlePage />} />
        <Route path="sign-in" element={<SignInPage />} />
        <Route path="account" element={<RequireSignIn><AccountPage /></RequireSignIn>} />
        <Route path="account/chats/:id" element={<RequireSignIn><ConversationPage /></RequireSignIn>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
