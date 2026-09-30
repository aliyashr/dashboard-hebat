import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from './features/auth/LoginPage';
import { ProgramsPage } from './features/programs/ProgramsPage';
import { ProposalsPage } from './features/proposals/ProposalsPage';
import { KnowledgePage } from './features/knowledge/KnowledgePage';
import { AdminUpdaterPage } from './features/admin/AdminUpdaterPage';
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
      </Route>

      {/* Hanya role UPDATER yang boleh mengelola data */}
      <Route element={<ProtectedRoute allowedRoles={['UPDATER']} />}>
        <Route path="/admin" element={<AdminUpdaterPage />} />
      </Route>

      {/* Fallback */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};



