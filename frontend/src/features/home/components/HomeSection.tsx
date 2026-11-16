import React from 'react';
import { Link } from 'react-router-dom';

/** Kartu bagian Beranda: judul, tautan "Lihat semua" opsional, isi. */
export const HomeSection: React.FC<{
  title: string;
  titleId: string;
  moreTo?: string;
  moreLabel?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ title, titleId, moreTo, moreLabel = 'Lihat semua', className = '', children }) => (
  <section aria-labelledby={titleId} className={`min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id={titleId} className="text-base font-bold text-slate-900">{title}</h2>
      {moreTo && (
        <Link to={moreTo} className="text-xs font-bold text-blue-700 underline-offset-2 hover:underline">
          {moreLabel}
        </Link>
      )}
    </div>
    {children}
  </section>
);

export const SubHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="mb-1 mt-4 text-[11px] font-bold uppercase tracking-wider text-slate-500 first:mt-0">{children}</h3>
);

/** Baris daftar yang bisa diklik (Link) dengan garis pemisah. */
export const RowLink: React.FC<{ to: string; children: React.ReactNode; label?: string }> = ({ to, children, label }) => (
  <li className="border-b border-slate-100 last:border-b-0">
    <Link
      to={to}
      aria-label={label}
      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      {children}
    </Link>
  </li>
);

export const Badge: React.FC<{ tone?: 'red' | 'amber' | 'blue' | 'slate'; children: React.ReactNode }> = ({ tone = 'slate', children }) => {
  const tones = {
    red: 'bg-red-50 text-red-700 ring-red-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    blue: 'bg-blue-50 text-blue-800 ring-blue-200',
    slate: 'bg-slate-50 text-slate-700 ring-slate-200',
  } as const;
  return (
    <span className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${tones[tone]}`}>
      {children}
    </span>
  );
};
