import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import DashboardPage from "./pages/DashboardPage";

import ArticlePage from "./pages/ArticlePage";
import KnowledgePage from "./pages/KnowledgePage";
import NotFoundPage from "./pages/NotFoundPage";
import SatisfactionPage from "./pages/SatisfactionPage";
import TicketPage from "./pages/TicketPage";
import TicketsPage from "./pages/TicketsPage";

export default function App() {
  return (
    <Routes>
      <Route path="satisfaction/:id" element={<SatisfactionPage />} />
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/tickets" replace />} />
        <Route path="tickets" element={<TicketsPage />} />
        <Route path="tickets/:id" element={<TicketPage />} />
        <Route path="dashboard" element={<DashboardPage />} />

        <Route path="knowledge" element={<KnowledgePage />} />
        <Route path="knowledge/new" element={<ArticlePage />} />
        <Route path="knowledge/:id" element={<ArticlePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
