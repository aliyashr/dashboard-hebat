import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

/** Panel bagian Beranda (gaya referensi KSTI): latar biru lembut, judul besar, isi berupa kartu putih. */
export const HomeSection: React.FC<{
  title: string;
  titleId: string;
  subtitle?: React.ReactNode;
  moreTo?: string;
  moreLabel?: string;
  tone?: 'tint' | 'blue';
  className?: string;
  children: React.ReactNode;
}> = ({ title, titleId, subtitle, moreTo, moreLabel = 'Lihat semua', tone = 'tint', className = '', children }) => (
  <section aria-labelledby={titleId} className={`min-w-0 rounded-[32px] p-5 sm:p-7 ${tone === 'blue' ? 'bg-[#d8e7fd]' : 'bg-[#eef3fb]'} ${className}`}>
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={titleId} className="text-2xl font-semibold tracking-tight text-[#0b2447]">{title}</h2>
        {subtitle && <div className="mt-1 text-[15px] text-slate-500">{subtitle}</div>}
      </div>
      {moreTo && (
        <Link
          to={moreTo}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          {moreLabel} <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
    {children}
  </section>
);

export const SubHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="mb-2 mt-5 px-1 text-[15px] font-semibold text-slate-600 first:mt-0">{children}</h3>
);

/** Baris yang bisa diklik: kartu putih bersudut besar. */
export const RowLink: React.FC<{ to: string; children: React.ReactNode; label?: string }> = ({ to, children, label }) => (
  <li>
    <Link
      to={to}
      aria-label={label}
      className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-[15px] transition hover:-translate-y-px hover:shadow-md hover:shadow-blue-200/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
    >
      {children}
    </Link>
  </li>
);

export const Badge: React.FC<{ tone?: 'red' | 'amber' | 'blue' | 'slate' | 'green'; children: React.ReactNode }> = ({ tone = 'slate', children }) => {
  const tones = {
    red: 'bg-red-50 text-red-700',
    amber: 'bg-[#eef3fb] text-[#0b2447]',
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-[#0b2447]/10 text-[#0b2447]',
    slate: 'bg-slate-100 text-slate-600',
  } as const;
  return (
    <span className={`inline-flex shrink-0 items-center rounded-lg px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
};
