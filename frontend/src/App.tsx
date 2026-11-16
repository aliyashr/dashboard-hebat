import React from 'react';
import { AppRoutes } from './app/routes';
import { useAuth } from './context/AuthContext';
import { FloatingCopilot } from './components/copilot/FloatingCopilot';

/** Akar aplikasi: seluruh route ada di app/routes.tsx; ASRI floating di semua halaman setelah login. */
export const App: React.FC = () => {
  const { isAuthenticated } = useAuth();

  return (
    <>
      <AppRoutes />
      {isAuthenticated && <FloatingCopilot />}
    </>
  );
};
