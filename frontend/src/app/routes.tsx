// Seluruh route Risbang Workspace (ARSITEKTUR.md bagian 6). File bersama, beku setelah Tahap 0.
import React from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { RequireAccess } from '../components/auth/RequireAccess';
import { LoginPage } from '../features/auth/LoginPage';
import { HomePage } from '../features/home/HomePage';
import { WorkspaceHomePage } from '../features/workspace/WorkspaceHomePage';
import { WorkspaceUnitPage } from '../features/workspace/WorkspaceUnitPage';
import { TeamWorkspacePage } from '../features/workspace/TeamWorkspacePage';
import { ProgramQueuePage } from '../features/program-queue/ProgramQueuePage';
import { ProgramProposalPage } from '../features/programs/ProgramProposalPage';
import { ProgramDetailPage } from '../features/programs/components/detail/ProgramDetailPage';
import { MonitoringPage } from '../features/monitoring/MonitoringPage';
import { KnowledgePage } from '../features/knowledge/KnowledgePage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { MyTasksPage } from '../features/program-plan/MyTasksPage';
import type { MyAccess } from '../types/access';
import { useAccess } from '../hooks/useAccess';

// Beranda Jalur E aktif sejak Tahap 3.
export const HOME_ENABLED = true;

const HomeRoute: React.FC = () => {
  const { access, isLoading, isError, refetch } = useAccess();
  if (HOME_ENABLED) return <HomePage />;
  if (isLoading || !access && !isError) return <p role="status">Memuat hak akses...</p>;
  if (isError || !access) return <button onClick={refetch}>Coba lagi memuat hak akses</button>;
  // Akun tanpa akses program (termasuk Administrator) harus memiliki tujuan yang dapat dibuka.
  const target = access.menu.program ? '/program' : access.menu.pengaturan ? '/pengaturan' : '/ruang-kerja';
  return <Navigate to={target} replace />;
};

/** /programs, /proposals lama -> route baru, dengan query string & hash dipertahankan. */
const LegacyRedirect: React.FC<{ to: string; extra?: Record<string, string> }> = ({ to, extra = {} }) => {
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  const query = params.toString();
  return <Navigate to={`${to}${query ? `?${query}` : ''}${hash}`} replace />;
};

const LegacyProgramDetailRedirect: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/program/${id}`} replace />;
};

const canOpenProgramQueue = (direktorat?: string) => (access: MyAccess) =>
  !!direktorat && access.program_queue_direktorats.includes(direktorat.toUpperCase() as never);

const ProgramQueueRoute: React.FC = () => {
  const { direktorat } = useParams<{ direktorat: string }>();
  return (
    <RequireAccess allow={canOpenProgramQueue(direktorat)}>
      <ProgramQueuePage />
    </RequireAccess>
  );
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/login" element={<LoginPage />} />

    {/* Semua pengguna login */}
    <Route element={<RequireAccess />}>
      <Route path="/" element={<HomeRoute />} />
      <Route path="/ruang-kerja" element={<WorkspaceHomePage />} />
      <Route path="/ruang-kerja/unit/:unitId" element={<WorkspaceUnitPage />} />
      <Route path="/ruang-kerja/tugas-saya" element={<MyTasksPage />} />
      <Route path="/ruang-kerja/tim/:unitId" element={<TeamWorkspacePage />} />
      <Route path="/ruang-kerja/program/:direktorat" element={<ProgramQueueRoute />} />
      <Route path="/profil" element={<ProfilePage />} />
    </Route>

    <Route element={<RequireAccess menu="program" />}>
      <Route path="/program" element={<ProgramProposalPage />} />
      <Route path="/program/:id" element={<ProgramDetailPage />} />
    </Route>

    <Route element={<RequireAccess menu="monitoring" />}>
      <Route path="/monitoring" element={<MonitoringPage />} />
    </Route>

    <Route element={<RequireAccess menu="knowledge" />}>
      <Route path="/knowledge" element={<KnowledgePage />} />
    </Route>

    <Route element={<RequireAccess menu="pengaturan" />}>
      <Route path="/pengaturan" element={<SettingsPage />} />
    </Route>

    {/* Route lama */}
    <Route path="/programs" element={<LegacyRedirect to="/program" extra={{ tab: 'program' }} />} />
    <Route path="/programs/:id" element={<LegacyProgramDetailRedirect />} />
    <Route path="/proposals" element={<LegacyRedirect to="/program" extra={{ tab: 'proposal' }} />} />

    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);
