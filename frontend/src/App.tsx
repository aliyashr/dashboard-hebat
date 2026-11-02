import React from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';

import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { DashboardNavigationProvider } from './components/layout/DashboardNavigationContext';
import { useAuth } from './context/AuthContext';
import { FloatingCopilot } from './components/copilot/FloatingCopilot';

import { LoginPage } from './features/auth/LoginPage';
import { ProgramsPage } from './features/programs/ProgramsPage';
import { ProposalsPage } from './features/proposals/ProposalsPage';
import { KnowledgePage } from './features/knowledge/KnowledgePage';
import { AdminUpdaterPage } from './features/admin/AdminUpdaterPage';
import { ProgramDetailPage } from './features/programs/components/detail/ProgramDetailPage';

const ProgramDetailPlaceholder: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  return (
    <DashboardLayout>
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Program Detail
          </p>

          <h1 className="mt-2 text-xl font-extrabold text-slate-900">
            Route berhasil dibuka
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            ID program:
          </p>

          <p className="mt-1 text-sm font-bold text-blue-600">
            {id}
          </p>

          <p className="mt-4 text-xs text-slate-400">
            Halaman detail program akan diimplementasikan pada langkah berikutnya.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
};

export const App: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <>
      <DashboardNavigationProvider>
        <Routes>
        <Route
          path="/login"
          element={<LoginPage />}
        />

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route
            path="/programs"
            element={<ProgramsPage />}
          />

          {/* Step 1: route detail program */}
          <Route
            path="/programs/:id"
            element={<ProgramDetailPage />}
          />
        </Route>

        <Route
          element={
            <ProtectedRoute allowedRoles={['SUPERVISOR', 'UPDATER', 'OPERATOR']} />
          }
        >
          <Route
            path="/proposals"
            element={<ProposalsPage />}
          />

          <Route
            path="/knowledge"
            element={<KnowledgePage />}
          />
        </Route>

        <Route
          element={
            <ProtectedRoute allowedRoles={['UPDATER', 'OPERATOR']} />
          }
        >
          <Route
            path="/admin"
            element={<AdminUpdaterPage />}
          />
        </Route>

        {/* Fallback */}
        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />
        </Routes>
      </DashboardNavigationProvider>

      {isAuthenticated && <FloatingCopilot />}
    </>
  );
};