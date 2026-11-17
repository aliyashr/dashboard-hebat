import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCopilotChat } from '../../hooks/useCopilotChat';
import { useAccess } from '../../hooks/useAccess';
import { AppMobileNav, AppRail, BrandLogos } from './AppTopNav';
import { DashboardFooter } from './DashboardFooter';
import { PageHeader, type PageHeaderProps } from './PageHeader';

/** Lebar panel ASRI saat di-dock (sama dengan FloatingCopilot). */
const COPILOT_WIDTH = 'clamp(420px, 32vw, 480px)';
/** Lebar rail navigasi kanan (desktop). Tombol ASRI bergeser sejauh ini lewat --app-rail. */
const RAIL_WIDTH = 96;

/**
 * Kerangka aplikasi Risbang Workspace (gaya mengikuti referensi KSTI):
 * latar terang dengan bentuk biru lembut, logo institusi di atas konten, rail ikon bulat di kanan
 * (desktop) atau bilah atas dengan "Buka menu" (mobile). Menu disaring dari /api/me/access.
 */
export const AppShell: React.FC<{ children: React.ReactNode; header?: PageHeaderProps }> = ({ children, header }) => {
  const { user, logout } = useAuth();
  const { access } = useAccess();
  const { isOpen, isDocked } = useCopilotChat();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [isDesktop, setIsDesktop] = useState(() => typeof window === 'undefined' || window.innerWidth >= 1024);
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isCopilotDocked = isDesktop && isOpen && isDocked;

  // Tombol ASRI (fixed di kanan bawah) digeser agar tidak menutupi rail.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--app-rail', isDesktop && !isCopilotDocked ? `${RAIL_WIDTH}px` : '0px');
    return () => { root.style.setProperty('--app-rail', '0px'); };
  }, [isDesktop, isCopilotDocked]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div
      className="dashboard-root flex h-dvh overflow-hidden bg-[#f6f9fe] text-slate-800 antialiased font-sans transition-[margin-right] duration-300 ease-in-out"
      style={{ marginRight: isCopilotDocked ? COPILOT_WIDTH : 0 }}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        {!isDesktop && (
          <header className="relative z-30 shrink-0 border-b border-slate-200/70 bg-white/90 backdrop-blur">
            <AppMobileNav key={pathname} access={access} userName={user?.name} onLogout={handleLogout} />
          </header>
        )}

        <main className="relative min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Bentuk biru lembut di latar (dekoratif) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[640px] overflow-hidden">
            <div className="app-bg-shape absolute -right-24 top-0 h-[560px] w-[62%] bg-gradient-to-bl from-[#d6e6fc] via-[#e6effd] to-[#f6f9fe]" />
            <div className="absolute -left-32 top-48 h-72 w-72 rounded-full bg-sky-100/50 blur-3xl" />
          </div>

          <div className="relative flex min-h-full flex-col">
            <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-10 pt-5 sm:px-8 lg:px-12 lg:pt-8">
              {isDesktop && <div className="mb-8"><BrandLogos /></div>}
              {header && <PageHeader {...header} />}
              {children}
            </div>
            <DashboardFooter compact={isCopilotDocked} />
          </div>
        </main>
      </div>

      {isDesktop && (
        <aside className="relative z-20 shrink-0" style={{ width: RAIL_WIDTH }}>
          <AppRail key={pathname} access={access} userName={user?.name} onLogout={handleLogout} />
        </aside>
      )}
    </div>
  );
};
