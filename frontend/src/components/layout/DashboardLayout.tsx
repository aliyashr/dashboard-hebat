import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCopilotChat } from '../../hooks/useCopilotChat';
import { DashboardHeader } from './DashboardHeader';
import { DashboardFooter } from './DashboardFooter';
import { SidebarNav } from './sidebar/SidebarNav';

/** Kerangka halaman dashboard dengan navigasi horizontal di header. */
export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { isOpen, isDocked, isSidebarOpen } = useCopilotChat();
  const navigate = useNavigate();

  const [isDesktop, setIsDesktop] = useState<boolean>(() => typeof window !== 'undefined' && window.innerWidth >= 768);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const showAdmin = user?.role === 'UPDATER' || user?.role === 'OPERATOR';
  const showGlobalAnalytics = user?.role !== 'OPERATOR';
  const isOperator = user?.role === 'OPERATOR';

  const isCopilotDocked = isDesktop && isOpen && isDocked;
  const copilotWidth = isSidebarOpen ? 'clamp(700px, 50vw, 780px)' : 'clamp(420px, 32vw, 480px)';

  return (
    <div
      className="dashboard-root flex h-dvh flex-col overflow-hidden bg-slate-100/90 text-slate-800 antialiased font-sans transition-[margin-right] duration-300 ease-in-out"
      style={{
        marginRight: isCopilotDocked ? copilotWidth : 0,
      }}
    >
      <DashboardHeader
        user={user}
        onLogout={handleLogout}
      />

      <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-2 sm:px-6 lg:px-8">
        <SidebarNav
          showAdmin={showAdmin}
          showGlobalAnalytics={showGlobalAnalytics}
          showOperatorProposals={isOperator}
        />
      </div>

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="flex min-h-full flex-col">
          <div className="flex-1 p-4 sm:p-6 lg:p-8">
            {children}
          </div>
          <DashboardFooter />
        </div>
      </main>
    </div>
  );
};
