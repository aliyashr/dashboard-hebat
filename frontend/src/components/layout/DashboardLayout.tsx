import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { SidebarBrand } from './sidebar/SidebarBrand';
import { SidebarFooter } from './sidebar/SidebarFooter';
import { SidebarNav } from './sidebar/SidebarNav';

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

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen bg-slate-100/90 text-slate-800 antialiased font-sans">
      <button
        type="button"
        aria-label="Tutup menu navigasi"
        onClick={() => setIsSidebarOpen(false)}
        className={`fixed inset-0 z-30 bg-slate-950/40 transition-opacity lg:hidden ${
          isSidebarOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[min(292px,85vw)] flex-col justify-between overflow-y-auto bg-gradient-to-b from-[#0d2f78] via-[#174699] to-[#a7d7f4] text-white transition-transform duration-200 lg:sticky lg:top-0 lg:z-20 lg:min-h-screen lg:h-screen lg:w-[292px] lg:shrink-0 lg:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4">
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            onClick={() => setIsSidebarOpen(false)}
            className="mb-2 ml-auto flex rounded-lg p-2 text-white/80 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
          <SidebarBrand />
          <SidebarNav
            showAdmin={showAdmin}
            showGlobalAnalytics={showGlobalAnalytics}
            operatorDirektorat={user?.role === 'OPERATOR' ? user.operatorDirektorat : null}
          />
        </div>
        <SidebarFooter user={user} onLogout={handleLogout} />
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="mb-4 flex items-center lg:hidden">
          <button
            type="button"
            aria-label="Buka menu navigasi"
            onClick={() => setIsSidebarOpen(true)}
            className="rounded-lg bg-white p-2 text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
        {children}
      </main>
    </div>
  );
};
