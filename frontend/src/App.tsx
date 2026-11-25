import React, { useEffect } from 'react';
import { AppRoutes } from './app/routes';
import { useAuth } from './context/AuthContext';
import { FloatingCopilot } from './components/copilot/FloatingCopilot';
import { useAppInfo } from './hooks/queries/org';
import { useAccess } from './hooks/useAccess';

/** Akar aplikasi: seluruh route ada di app/routes.tsx; ASRI floating di semua halaman setelah login. */
export const App: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { data: appInfo } = useAppInfo();
  const { access } = useAccess();

  // Judul tab browser mengikuti Pengaturan > Aplikasi > Nama aplikasi.
  useEffect(() => {
    if (appInfo?.['app.name']) document.title = appInfo['app.name'];
  }, [appInfo]);

  return (
    <>
      <AppRoutes />
      {isAuthenticated && !access?.join_required && <FloatingCopilot />}
    </>
  );
};
