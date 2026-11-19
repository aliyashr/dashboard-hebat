// Milik Jalur B. Dipakai Jalur A (halaman Ruang Kerja).
// PROPS FINAL (Tahap 0): jangan diubah tanpa koordinasi. Isi tampilan boleh diubah Jalur B.
//
// Satu baris per direktorat dengan hierarki sederhana: jumlah PROGRAM yang perlu ditindaklanjuti (angka utama),
// status ("Perlu update" / "Tidak ada antrean"), dan satu aksi "Lihat antrean". Rincian (tahap overdue, jatuh tempo,
// proposal, pencairan) sengaja tidak ditampilkan di sini; semuanya ada di halaman antrean direktorat.
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ClipboardList } from 'lucide-react';
import { useAccess } from '../../../hooks/useAccess';
import { useProgramQueueSummary } from '../../../hooks/queries/programQueue';
import type { Direktorat } from '../../../types/access';
import type { Period } from '../../../types/common';
import type { ProgramQueueSummaryItem } from '../../../types/programQueue';

export interface ProgramQueueCardsProps {
  /**
   * Ringkasan per direktorat dari GET /api/program-queue/summary.
   * Bila tidak diisi, ringkasan dimuat sendiri melalui useProgramQueueSummary.
   */
  items?: ProgramQueueSummaryItem[];
  /** Periode untuk angka "jatuh tempo". Default 'week'. */
  period?: Period;
  /** 'full' = baris besar (Ruang Kerja), 'compact' = baris ringkas. */
  variant?: 'full' | 'compact';
  /** Default: navigasi ke /ruang-kerja/program/:direktorat. */
  onSelect?: (direktorat: Direktorat) => void;
  className?: string;
}

const DirektoratRow: React.FC<{ direktorat: Direktorat; item?: ProgramQueueSummaryItem; loading: boolean; compact: boolean }> = ({
  direktorat, item, loading, compact,
}) => {
  const count = item?.program_count ?? 0;
  const pending = count > 0;
  return (
    <>
      <span className={`flex shrink-0 items-center justify-center rounded-2xl ${compact ? 'h-10 w-10' : 'h-12 w-12'} ${pending ? 'bg-[#0b2447] text-white' : 'bg-emerald-50 text-emerald-600'}`}>
        {!loading && !pending ? <CheckCircle2 className="h-5 w-5" aria-hidden /> : <ClipboardList className="h-5 w-5" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block font-semibold text-[#0b2447] ${compact ? 'text-[15px]' : 'text-lg'}`}>{direktorat}</span>
        {loading ? (
          <span className="mt-1 block h-4 w-28 animate-pulse rounded bg-slate-100" aria-label="Memuat" />
        ) : pending ? (
          <>
            <span className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-amber-700">
              <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />Perlu update
            </span>
            {/* Seberapa mendesak: tahap yang paling lama melewati target. */}
            {item?.oldest_overdue_days ? (
              <span className="mt-0.5 block text-xs font-medium leading-snug text-red-600">
                Terlama lewat {item.oldest_overdue_days} hari
              </span>
            ) : null}
          </>
        ) : (
          <span className="mt-0.5 block whitespace-nowrap text-sm text-emerald-700">Tidak ada antrean</span>
        )}
      </span>
      {!loading && pending && (
        <span className="shrink-0 text-right">
          <span className={`block font-semibold tabular-nums leading-none text-[#0b2447] ${compact ? 'text-2xl' : 'text-3xl'}`}>{count}</span>
          <span className="mt-1 block text-xs text-slate-500">program</span>
        </span>
      )}
      <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-semibold text-blue-700 transition group-hover:bg-blue-50">
        <span className="hidden sm:inline">Lihat antrean</span>
        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden />
      </span>
    </>
  );
};

/**
 * Baris "Update Program" per direktorat, hanya untuk direktorat tempat pengguna punya permission antrean.
 * Angka utama = program unik yang perlu ditindaklanjuti di kelompok yang boleh dilihat pengguna.
 */
export const ProgramQueueCards: React.FC<ProgramQueueCardsProps> = ({ items, period = 'week', variant = 'full', onSelect, className = '' }) => {
  const { access } = useAccess();
  const allowed = access?.program_queue_direktorats ?? [];
  const query = useProgramQueueSummary(period, { enabled: items === undefined && allowed.length > 0 });
  const summaries = items ?? query.data;
  const direktorats = allowed.filter((direktorat) => !summaries || summaries.some((item) => item.direktorat === direktorat));
  if (direktorats.length === 0) return null;
  const loading = !summaries && !query.isError;
  const compact = variant === 'compact';

  return (
    <div className={className}>
      {items === undefined && query.isError && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-red-50 p-3 text-sm text-red-800">
          Ringkasan belum dapat dimuat.
          <button type="button" onClick={() => void query.refetch()} className="shrink-0 font-semibold underline">Coba lagi</button>
        </div>
      )}
      <ul className="space-y-3">
        {direktorats.map((direktorat) => {
          const item = summaries?.find((i) => i.direktorat === direktorat);
          const pending = (item?.program_count ?? 0) > 0;
          const urgency = item?.oldest_overdue_days ? `, terlama lewat ${item.oldest_overdue_days} hari` : '';
          const label = `Lihat antrean Update Program ${direktorat}${item ? (pending ? `, ${item.program_count} program perlu update${urgency}` : ', tidak ada antrean') : ''}`;
          const cls = `group flex w-full items-center gap-3 rounded-3xl bg-white text-left transition hover:shadow-md hover:shadow-blue-200/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 ${compact ? 'px-4 py-3' : 'px-5 py-4'}`;
          const body = <DirektoratRow direktorat={direktorat} item={item} loading={loading} compact={compact} />;
          return (
            <li key={direktorat}>
              {onSelect ? (
                <button type="button" aria-label={label} className={cls} onClick={() => onSelect(direktorat)}>{body}</button>
              ) : (
                <Link to={`/ruang-kerja/program/${direktorat}?period=${period}`} aria-label={label} className={cls}>{body}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
