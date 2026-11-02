import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCopilotChat } from '../../hooks/useCopilotChat';
import { DashboardHeader } from './DashboardHeader';
import { DashboardFooter } from './DashboardFooter';

/** Kerangka halaman dashboard dengan navigasi horizontal di header. */
export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { isOpen, isDocked } = useCopilotChat();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [isDesktop, setIsDesktop] = useState<boolean>(() => typeof window !== 'undefined' && window.innerWidth >= 768);
  const [isWideScreen, setIsWideScreen] = useState<boolean>(() => typeof window !== 'undefined' && window.innerWidth >= 1280);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 768);
      setIsWideScreen(window.innerWidth >= 1280);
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
  const pageInfo = pathname.startsWith('/programs/')
    ? {
        breadcrumb: ['Beranda', 'Program', 'Detail Program'],
        title: 'Dashboard Program Pendanaan',
        description: 'Lihat informasi, tahapan, anggaran, dan proposal terkait program ini.',
      }
    : pathname === '/proposals'
      ? {
          breadcrumb: ['Beranda', 'Dashboard', 'Proposal'],
          title: 'Dashboard Program Pendanaan',
          description: 'Pantau tahapan, status pencairan, dan ringkasan keuangan proposal.',
        }
      : pathname === '/knowledge'
        ? {
            breadcrumb: ['Beranda', 'Dashboard', 'Research Knowledge'],
            title: 'Dashboard Program Pendanaan',
            description: 'Jelajahi peta riset, institusi, topik, serta luaran penelitian.',
          }
        : pathname === '/admin'
          ? {
              breadcrumb: ['Beranda', 'Dashboard', 'Panel Admin'],
              title: 'Dashboard Program Pendanaan',
              description: 'Kelola program, perbarui tahapan, dan unggah data proposal.',
            }
          : {
              breadcrumb: ['Beranda', 'Dashboard', 'Program'],
              title: 'Dashboard Program Pendanaan',
              description: 'Pantau perumusan, pelaksanaan, anggaran, dan capaian program pendanaan.',
            };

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
        compact={isCopilotDocked}
        compactNav={isCopilotDocked || !isWideScreen}
      />

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-white">
        <div className="flex min-h-full flex-col rounded-t-[28px] bg-slate-100">
          <div className="flex-1 p-4 sm:p-6 lg:p-8">
            <header className="mt-1 mb-8 px-1 pt-1 sm:mb-10 sm:px-2">
              <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500 sm:text-sm">
                {pageInfo.breadcrumb.map((label, index) => (
                  <React.Fragment key={`${label}-${index}`}>
                    {index > 0 && <span className="text-slate-400">/</span>}
                    <span
                      className={index === pageInfo.breadcrumb.length - 1 ? 'font-semibold text-slate-900' : ''}
                      aria-current={index === pageInfo.breadcrumb.length - 1 ? 'page' : undefined}
                    >
                      {label}
                    </span>
                  </React.Fragment>
                ))}
              </nav>

              <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-[2.75rem]">
                {pageInfo.title === 'Dashboard Program Pendanaan' ? (
                  <>
                    Dashboard <span className="text-[#0a2c8b]">Program Pendanaan</span>
                  </>
                ) : pageInfo.title}
              </h1>

              <p className="mt-2 text-sm text-slate-600 sm:text-base">
                {pageInfo.description}
              </p>
            </header>

            {children}
          </div>
          <DashboardFooter compact={isCopilotDocked} />
        </div>
      </main>
    </div>
  );
};