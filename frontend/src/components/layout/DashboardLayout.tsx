import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { DashboardHeader } from './DashboardHeader';
import { DashboardFooter } from './DashboardFooter';
import { SidebarNav } from './sidebar/SidebarNav';
import { FloatingCopilot } from '../copilot/FloatingCopilot';

/** Kerangka halaman dashboard dengan navigasi horizontal di header. */
export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const showAdmin = user?.role === 'UPDATER' || user?.role === 'OPERATOR';
  const showGlobalAnalytics = user?.role !== 'OPERATOR';
  const isOperator = user?.role === 'OPERATOR';

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-100/90 text-slate-800 antialiased font-sans">
      <DashboardHeader
        user={user}
        onLogout={handleLogout}
      />

      <div className="shrink-0 bg-white px-4 pb-2 pt-3 sm:px-6 lg:px-8">
        <h1 className="font-poppins mt-6 text-3xl font-semibold leading-tight sm:text-4xl">
          <span className="text-slate-900">Dashboard</span>{' '}
          <span className="text-amber-400">Penelitian</span>
        </h1>
      </div>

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

      {/* Floating AI Copilot Widget */}
      <FloatingCopilot />
    </div>
  );
};
