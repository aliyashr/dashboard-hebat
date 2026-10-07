import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { DashboardHeader } from './DashboardHeader';
import { SidebarNav } from './sidebar/SidebarNav';
import { FloatingCopilot } from '../copilot/FloatingCopilot';

/** Kerangka halaman dashboard: sidebar kiri + area konten. */
export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const showAdmin = user?.role === 'UPDATER' || user?.role === 'OPERATOR';
  const showGlobalAnalytics = user?.role !== 'OPERATOR';
  const isOperator = user?.role === 'OPERATOR';

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-100/90 text-slate-800 antialiased font-sans">
      <DashboardHeader
        user={user}
        isOperator={isOperator}
        isSidebarOpen={isSidebarOpen}
        onToggleMenu={() => setIsSidebarOpen((open) => !open)}
        onLogout={handleLogout}
      />

      <div className="relative flex min-h-0 flex-1">
        {!isOperator && (
          <>
            <button
              type="button"
              aria-label="Tutup menu navigasi"
              onClick={() => setIsSidebarOpen(false)}
              className={`fixed inset-x-0 bottom-0 top-[108px] z-30 bg-slate-950/40 transition-opacity lg:hidden ${
                isSidebarOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
              }`}
            />

            <aside
              className={`fixed bottom-0 left-0 top-[108px] z-40 flex w-[min(292px,85vw)] flex-col overflow-hidden bg-gradient-to-b from-[#0d2f78] via-[#174699] to-[#a7d7f4] text-white transition-transform duration-200 lg:sticky lg:bottom-auto lg:top-0 lg:h-full lg:w-[292px] lg:shrink-0 lg:translate-x-0 ${
                isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
              }`}
            >
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <SidebarNav
                  showAdmin={showAdmin}
                  showGlobalAnalytics={showGlobalAnalytics}
                  operatorDirektorat={null}
                />
              </div>
            </aside>
          </>
        )}

        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Floating AI Copilot Widget */}
      <FloatingCopilot />
    </div>
  );
};
