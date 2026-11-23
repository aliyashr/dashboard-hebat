import React from 'react';
import { useLocation } from 'react-router-dom';
import { AppShell } from './AppShell';
import { usePageChrome } from './PageChrome';
import type { PageHeaderProps } from './PageHeader';

const DASHBOARD_TITLE = (
  <>
    Dashboard <span className="text-[#0a2c8b]">Program Pendanaan</span>
  </>
);

/** Judul bawaan per route untuk halaman lama yang merender DashboardLayout sendiri. */
function defaultHeader(pathname: string, search: string): PageHeaderProps {
  if (pathname.startsWith('/program/')) {
    return {
      breadcrumb: ['Beranda', 'Program & Proposal', 'Detail Program'],
      title: 'Detail program',
      description: 'Lihat informasi, tahapan, anggaran, dan proposal terkait program ini.',
    };
  }
  if (pathname === '/program' && new URLSearchParams(search).get('tab') === 'proposal') {
    return {
      breadcrumb: ['Beranda', 'Program & Proposal', 'Proposal'],
      title: DASHBOARD_TITLE,
      description: 'Pantau tahapan, status pencairan, dan ringkasan keuangan proposal.',
    };
  }
  if (pathname === '/knowledge') {
    return {
      breadcrumb: ['Beranda', 'Research Knowledge'],
      title: 'Research Knowledge',
      description: 'Jelajahi peta riset, institusi, topik, serta luaran penelitian.',
    };
  }
  return {
    breadcrumb: ['Beranda', 'Program & Proposal', 'Program'],
    title: DASHBOARD_TITLE,
    description: 'Pantau perumusan, pelaksanaan, anggaran, dan capaian program pendanaan.',
  };
}

/**
 * Pembungkus kompatibilitas untuk halaman lama (Program, Proposal, Detail Program, Knowledge).
 * Sejak Tahap 0 merender AppShell (sidebar Risbang Workspace). Halaman pembungkus dapat
 * mengganti judul / menambah tab & panel lewat PageChromeProvider.
 */
export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname, search } = useLocation();
  const chrome = usePageChrome();
  const base = defaultHeader(pathname, search);

  return (
    <AppShell
      header={{
        breadcrumb: chrome?.breadcrumb ?? base.breadcrumb,
        title: chrome?.title ?? base.title,
        description: chrome?.description ?? base.description,
        extra: chrome?.headerExtra,
      }}
    >
      {chrome?.beforeContent}
      {children}
    </AppShell>
  );
};
