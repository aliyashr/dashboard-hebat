import React from 'react';
import { formatPercent } from '../../../lib/format';

/**
 * Bagian bersama kartu daftar (kartu program dan kartu proposal) agar desainnya sama:
 * cangkang kartu, tombol aksi, baris progres tahap, baris nilai, dan area gulir.
 */

/**
 * Cangkang kartu: warna & border sama dengan kartu statistik (`panel panel-accent`:
 * latar putih, cahaya biru lembut, border biru tipis), sudut seperti kartu ringkasan.
 */
export const ListCard: React.FC<{
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
  'data-id'?: string;
}> = ({ onClick, children, className = '', ...rest }) => (
  <article
    data-id={rest['data-id']}
    onClick={onClick}
    className={`panel panel-accent flex cursor-pointer flex-col rounded-[28px] p-5 transition hover:shadow-[0_14px_40px_-20px_rgba(30,90,230,0.5)] ${className}`}
  >
    {children}
  </article>
);

/** Judul kartu: selalu setinggi dua baris agar bagian di bawahnya sejajar antarkartu. */
export const ListCardTitle: React.FC<{ children: React.ReactNode; title: string }> = ({ children, title }) => (
  <h3 className="mt-3 line-clamp-2 min-h-[2.75rem] text-[16px] font-semibold leading-snug text-[#0b2447]" title={title}>
    {children}
  </h3>
);

/** Lencana direktorat & sumber dana. */
export const ListCardTags: React.FC<{ direktorat: string; sumberDana?: string | null }> = ({ direktorat, sumberDana }) => (
  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
    <span className="rounded-full bg-[#eef3fb] px-2.5 py-0.5 font-semibold text-[#0b2447]">{direktorat}</span>
    {sumberDana && (
      <span className="rounded-full px-2.5 py-0.5 font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">{sumberDana}</span>
    )}
  </div>
);

/** Tahap aktif: label + angka di kanan, nama tahap satu baris, progress bar. */
export const StageProgress: React.FC<{ stageLabel: string; percent: number; caption?: string }> = ({
  stageLabel,
  percent,
  caption,
}) => {
  const value = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-xs font-medium text-slate-500">Tahap aktif</dt>
        <span className="text-xs font-semibold tabular-nums text-[#0b2447]">{caption ?? formatPercent(value)}</span>
      </div>
      <dd className="mt-1">
        <span className="block truncate text-sm font-semibold text-slate-800" title={stageLabel}>{stageLabel}</span>
        <span className="mt-2 block h-2 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Progres tahap ${caption ?? formatPercent(value)}`}>
          <span className={`block h-full rounded-full ${value >= 100 ? 'bg-[#0b2447]' : 'bg-brand-600'}`} style={{ width: formatPercent(value) }} />
        </span>
      </dd>
    </div>
  );
};

/** Satu baris "label ... nilai" (mis. nominal serapan dana). */
export const ValueRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-baseline justify-between gap-3">
    <dt className="text-xs font-medium text-slate-500">{label}</dt>
    <dd className="text-sm font-semibold tabular-nums text-[#0b2447]">{children}</dd>
  </div>
);

/** Tombol aksi kartu: border navy, terisi navy saat hover. Klik tidak membuka kartu. */
export const CardActionButton: React.FC<{ onClick: () => void; icon: React.ElementType; children: React.ReactNode }> = ({
  onClick,
  icon: Icon,
  children,
}) => (
  <button
    type="button"
    onClick={(event) => { event.stopPropagation(); onClick(); }}
    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#0b2447] bg-white px-4 py-2 text-sm font-semibold text-[#0b2447] transition hover:bg-[#0b2447] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
  >
    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
    {children}
  </button>
);

/** Baris tombol di dasar kartu (selalu menempel ke bawah). */
export const CardActions: React.FC<{ children: React.ReactNode; columns: 1 | 2 }> = ({ children, columns }) => (
  <div className={`mt-auto grid gap-2 pt-4 ${columns === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>{children}</div>
);

/** Area gulir grid kartu: kira-kira dua baris kartu terlihat, sisanya digulir. */
export const CardScrollArea = React.forwardRef<HTMLDivElement, { children: React.ReactNode; className?: string }>(
  ({ children, className = '' }, ref) => (
    <div ref={ref} className={`max-h-[42rem] overflow-y-auto rounded-[24px] pr-1 [scrollbar-gutter:stable] ${className}`}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">{children}</div>
    </div>
  ),
);
CardScrollArea.displayName = 'CardScrollArea';
