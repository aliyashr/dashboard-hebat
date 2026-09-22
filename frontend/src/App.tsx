import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from './pages/login/LoginPage';
import { ProgramsPage } from './pages/programs/ProgramsPage';
import { ProposalsPage } from './pages/proposals/ProposalsPage';
import { KnowledgePage } from './pages/knowledge/KnowledgePage';
import { AdminUpdaterPage } from './pages/admin/AdminUpdaterPage';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

export const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      {/* Protected Routes */}
      <Route element={<ProtectedRoute />}>
        <Route path="/programs" element={<ProgramsPage />} />
        <Route path="/proposals" element={<ProposalsPage />} />
        <Route path="/knowledge" element={<KnowledgePage />} />
        <Route path="/admin" element={<AdminUpdaterPage />} />
      </Route>

      {/* Fallback */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};



