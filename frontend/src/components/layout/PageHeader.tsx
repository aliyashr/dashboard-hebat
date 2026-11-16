import React from 'react';

export interface PageHeaderProps {
  breadcrumb?: string[];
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
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500 sm:text-sm">
        {breadcrumb.map((label, index) => (
          <React.Fragment key={`${label}-${index}`}>
            {index > 0 && <span className="text-slate-400">/</span>}
            <span
              className={index === breadcrumb.length - 1 ? 'font-semibold text-slate-900' : ''}
              aria-current={index === breadcrumb.length - 1 ? 'page' : undefined}
            >
              {label}
            </span>
          </React.Fragment>
        ))}
      </nav>
    )}
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-[2.75rem]">{title}</h1>
        {description && <p className="mt-2 text-sm text-slate-600 sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
    {extra && <div className="mt-5">{extra}</div>}
  </header>
);
