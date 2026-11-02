import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCopilotChat } from '../../hooks/useCopilotChat';
import { DashboardHeader } from './DashboardHeader';
import { DashboardFooter } from './DashboardFooter';

/** Kerangka halaman dashboard dengan navigasi horizontal di header. */
export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { isOpen, isDocked } = useCopilotChat();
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
  const copilotWidth = 'clamp(420px, 32vw, 480px)';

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
        showAdmin={showAdmin}
        showGlobalAnalytics={showGlobalAnalytics}
        showOperatorProposals={isOperator}
      />

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-white">
        <div className="flex min-h-full flex-col rounded-t-[28px] bg-slate-100">
          <div className="flex-1 p-4 sm:p-6 lg:p-8">
            <header className="mb-6 px-1 pt-1 sm:mb-8 sm:px-2">
              <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-[2.75rem]">
                Dashboard <span className="text-slate-950">Program Pendanaan</span>
              </h1>
            </header>
            {children}
          </div>
          <DashboardFooter />
        </div>
      </main>
    </div>
  );
};
