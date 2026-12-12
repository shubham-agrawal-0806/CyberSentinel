import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { LatestRedirect } from './components/nav';
import { Spinner } from './components/ui';
import './index.css';

const Overview = lazy(() => import('./pages/Overview'));
const Investigate = lazy(() => import('./pages/Investigate'));
const InvestigationView = lazy(() => import('./pages/InvestigationView'));
const Correlation = lazy(() => import('./pages/Correlation'));
const Risk = lazy(() => import('./pages/Risk'));
const Intelligence = lazy(() => import('./pages/Intelligence'));
const HistoryPage = lazy(() => import('./pages/History'));
const Reports = lazy(() => import('./pages/Reports'));
const ReportView = lazy(() => import('./pages/ReportView'));
const SettingsPage = lazy(() => import('./pages/Settings'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Overview />} />
            <Route path="investigate" element={<Investigate />} />
            <Route path="investigations/:id" element={<InvestigationView />} />
            <Route path="investigations/:id/correlation" element={<Correlation />} />
            <Route path="investigations/:id/risk" element={<Risk />} />
            <Route path="pipeline" element={<LatestRedirect kind="pipeline" />} />
            <Route path="results" element={<LatestRedirect kind="results" />} />
            <Route path="correlation" element={<LatestRedirect kind="correlation" />} />
            <Route path="risk" element={<LatestRedirect kind="risk" />} />
            <Route path="intelligence" element={<Intelligence />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="reports" element={<Reports />} />
            <Route path="reports/:id" element={<ReportView />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Overview />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
);
