import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { SidebarBrand } from './sidebar/SidebarBrand';
import { SidebarFooter } from './sidebar/SidebarFooter';
import { SidebarNav } from './sidebar/SidebarNav';

/** Kerangka halaman dashboard: sidebar kiri + area konten. */
export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const showAdmin = user?.role === 'UPDATER' || (user?.role as string) === 'ADMIN';

  return (
    <div className="flex min-h-screen bg-slate-100/90 text-slate-800 antialiased font-sans">
      <aside className="w-[292px] bg-gradient-to-b from-[#0d2f78] via-[#174699] to-[#a7d7f4] flex flex-col justify-between shrink-0 z-20 min-h-screen sticky top-0 h-screen overflow-y-auto text-white">
        <div className="p-4">
          <SidebarBrand />
          <SidebarNav showAdmin={showAdmin} />
        </div>
        <SidebarFooter user={user} onLogout={handleLogout} />
      </aside>

      <main className="flex-1 min-w-0 p-8 overflow-y-auto">{children}</main>
    </div>
  );
};
