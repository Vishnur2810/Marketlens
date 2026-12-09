import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { CompetitorsPage } from './pages/CompetitorsPage';
import { CompetitorDetailPage } from './pages/CompetitorDetailPage';
import { ComparePage } from './pages/ComparePage';
import { ResearchPage } from './pages/ResearchPage';
import { OpportunitiesPage } from './pages/OpportunitiesPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ReportsPage } from './pages/ReportsPage';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/competitors" element={<CompetitorsPage />} />
        <Route path="/competitors/:id" element={<CompetitorDetailPage />} />
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/research" element={<ResearchPage />} />
        <Route path="/opportunities" element={<OpportunitiesPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Layout>
  );
}
