import React from 'react';
import { Link } from 'react-router-dom';

/** Item breadcrumb: teks biasa, atau { label, to } agar bisa diklik ke halaman tersebut. */
export type BreadcrumbItem = string | { label: string; to?: string };

/** Halaman induk yang namanya tetap; breadcrumb berupa teks dengan nama ini otomatis menjadi tautan. */
const KNOWN_PATHS: Record<string, string> = {
  Beranda: '/',
  'Ruang Kerja': '/ruang-kerja',
  'Program & Proposal': '/program',
};

const toItem = (item: BreadcrumbItem) => (typeof item === 'string' ? { label: item, to: KNOWN_PATHS[item] } : item);

export interface PageHeaderProps {
  breadcrumb?: BreadcrumbItem[];
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Konten di bawah judul (tab, tombol aksi). */
  extra?: React.ReactNode;
  /** Konten di kanan judul (filter periode, tombol utama). */
  actions?: React.ReactNode;
}

/** Judul halaman standar: breadcrumb, judul, deskripsi, aksi kanan, dan slot tambahan. */
export const PageHeader: React.FC<PageHeaderProps> = ({ breadcrumb, title, description, extra, actions }) => (
  <header className="mt-1 mb-8 px-1 pt-1 sm:mb-10 sm:px-2">
    {breadcrumb && breadcrumb.length > 0 && (
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-500">
        {breadcrumb.map(toItem).map(({ label, to }, index) => {
          const last = index === breadcrumb.length - 1;
          return (
            <React.Fragment key={`${label}-${index}`}>
              {index > 0 && <span className="text-slate-400" aria-hidden="true">/</span>}
              {/* Item terakhir = halaman saat ini, jadi tidak ditautkan. */}
              {to && !last ? (
                <Link to={to} className="rounded transition hover:text-blue-700 hover:underline">
                  {label}
                </Link>
              ) : (
                <span className={last ? 'font-semibold text-slate-900' : ''} aria-current={last ? 'page' : undefined}>
                  {label}
                </span>
              )}
            </React.Fragment>
          );
        })}
      </nav>
    )}
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold leading-[1.1] tracking-tight text-[#0b2447] sm:text-5xl lg:text-[3.5rem]">{title}</h1>
        {description && <p className="mt-3 text-base text-slate-500 sm:text-lg">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
    {extra && <div className="mt-5">{extra}</div>}
  </header>
);
