import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCopilotChat } from '../../hooks/useCopilotChat';
import { useAccess } from '../../hooks/useAccess';
import { AppSidebar } from './AppSidebar';
import { DashboardFooter } from './DashboardFooter';
import { PageHeader, type PageHeaderProps } from './PageHeader';

/**
 * Kerangka aplikasi Risbang Workspace: sidebar kiri (wireframe), area konten, footer.
 * Menu disaring dari /api/me/access. ASRI tetap floating (dirender di App), dan saat
 * di-dock di kanan, konten diberi margin kanan seperti sebelumnya.
 */
export const AppShell: React.FC<{ children: React.ReactNode; header?: PageHeaderProps }> = ({ children, header }) => {
  const { user, logout } = useAuth();
  const { access } = useAccess();
  const { isOpen, isDocked } = useCopilotChat();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [isDesktop, setIsDesktop] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1024);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Tutup drawer saat pindah halaman
  useEffect(() => setDrawerOpen(false), [pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isCopilotDocked = isDesktop && isOpen && isDocked;
  const copilotWidth = 'clamp(420px, 32vw, 480px)';
  const compactSidebar = isCopilotDocked && window.innerWidth < 1536;

  return (
    <div
      className="dashboard-root flex h-dvh overflow-hidden bg-slate-100/90 text-slate-800 antialiased font-sans transition-[margin-right] duration-300 ease-in-out"
      style={{ marginRight: isCopilotDocked ? copilotWidth : 0 }}
    >
      {/* Sidebar desktop */}
      {isDesktop && (
        <aside className={`shrink-0 border-r border-slate-200 ${compactSidebar ? 'w-20' : 'w-64'}`}>
          <AppSidebar access={access} userName={user?.name} compact={compactSidebar} onLogout={handleLogout} />
        </aside>
      )}

      {/* Drawer mobile */}
      {!isDesktop && drawerOpen && (
        <div className="fixed inset-0 z-40 flex">
          <button
            type="button"
            aria-label="Tutup menu"
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-xl">
            <button
              type="button"
              aria-label="Tutup menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-2 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <AppSidebar
              access={access}
              userName={user?.name}
              onLogout={handleLogout}
              onNavigate={() => setDrawerOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {!isDesktop && (
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4">
            <button
              type="button"
              aria-label="Buka menu"
              onClick={() => setDrawerOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <img src="/logos/logo-risbang.webp" alt="Ditjen Risbang" className="h-7 w-auto object-contain" />
            <span className="truncate text-sm font-extrabold text-slate-950">Risbang Workspace</span>
          </header>
        )}

        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="flex min-h-full flex-col bg-slate-100">
            <div className="flex-1 p-4 sm:p-6 lg:p-8">
              {header && <PageHeader {...header} />}
              {children}
            </div>
            <DashboardFooter compact={isCopilotDocked} />
          </div>
        </main>
      </div>
    </div>
  );
};
