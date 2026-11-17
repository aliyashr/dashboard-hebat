// Milik Jalur B. Dipakai Jalur A (halaman pilih ruang kerja, 2a) dan Jalur E (Beranda).
// PROPS FINAL (Tahap 0): jangan diubah tanpa koordinasi. Isi tampilan boleh diubah Jalur B.
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList } from 'lucide-react';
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
  /** 'full' = kartu besar (Ruang Kerja), 'compact' = baris ringkas (Beranda). */
  variant?: 'full' | 'compact';
  /** Default: navigasi ke /ruang-kerja/program/:direktorat. */
  onSelect?: (direktorat: Direktorat) => void;
  className?: string;
}

const NAMES: Record<Direktorat, string> = { DPPM: 'DPPM', DHK: 'DHK', DBTPP: 'DBTPP' };

/** Satu angka berlabel. Nilai null = kelompok tanpa izin (tidak ditampilkan, bukan nol). */
const Metric: React.FC<{ value: number | null; label: string; tone: string }> = ({ value, label, tone }) =>
  value === null ? null : (
    <span className={`flex min-w-0 flex-col rounded-2xl px-3 py-2.5 ${value > 0 ? tone : 'bg-slate-50 text-slate-400'}`}>
      <span className="text-xl font-semibold tabular-nums leading-tight">{value}</span>
      <span className="text-xs font-medium leading-snug">{label}</span>
    </span>
  );

/**
 * Kartu "Update Program <Direktorat>" — hanya untuk direktorat tempat pengguna punya permission program.
 * Kelompok tanpa permission tidak menampilkan hitungan; null tidak dianggap nol.
 */
export const ProgramQueueCards: React.FC<ProgramQueueCardsProps> = ({ items, period = 'week', variant = 'full', onSelect, className = '' }) => {
  const { access } = useAccess();
  const allowed = access?.program_queue_direktorats ?? [];
  const query = useProgramQueueSummary(period, { enabled: items === undefined && allowed.length > 0 });
  const summaries = items ?? query.data;
  const direktorats = allowed.filter((direktorat) => !summaries || summaries.some((item) => item.direktorat === direktorat));
  if (direktorats.length === 0) return null;

  return (
    <div className={className}>
      {items === undefined && query.isError && <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-red-50 p-3 text-sm text-red-800">Ringkasan belum dapat dimuat.<button type="button" onClick={() => void query.refetch()} className="shrink-0 font-semibold underline">Coba lagi</button></div>}
      <div className={`grid gap-4 ${variant === 'full' ? 'sm:grid-cols-2 xl:grid-cols-3' : ''}`}>
      {direktorats.map((direktorat) => {
        const counts = summaries?.find((i) => i.direktorat === direktorat)?.counts;
        const total = counts ? [counts.overdue_stages, counts.due_stages, counts.proposals_need_move, counts.pencairan_need_action].reduce<number>((sum, n) => sum + (n ?? 0), 0) : null;
        const body = (
          <>
            <span className="flex items-start justify-between gap-3">
              <span className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0b2447] text-white"><ClipboardList className="h-5 w-5" /></span>
                <span>
                  <span className="block text-lg font-semibold text-[#0b2447]">Update Program {NAMES[direktorat]}</span>
                  <span className="block text-sm text-slate-500">
                    {counts ? (total ? `${total} hal perlu ditindaklanjuti` : 'Semua beres, tidak ada antrean') : query.isError ? 'Buka antrean untuk melihat detail' : 'Memuat ringkasan...'}
                  </span>
                </span>
              </span>
              <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-600" />
            </span>
            {counts && variant === 'full' && (
              <span className="mt-4 grid grid-cols-2 gap-2">
                <Metric value={counts.overdue_stages} label="tahap overdue" tone="bg-red-50 text-red-700" />
                <Metric value={counts.due_stages} label="jatuh tempo" tone="bg-amber-50 text-amber-800" />
                <Metric value={counts.proposals_need_move} label="proposal perlu pindah tahap" tone="bg-blue-50 text-blue-800" />
                <Metric value={counts.pencairan_need_action} label="pencairan perlu tindak lanjut" tone="bg-violet-50 text-violet-800" />
              </span>
            )}
          </>
        );
        const cls =
          'group block rounded-[28px] bg-white p-5 text-left shadow-[0_14px_40px_-24px_rgba(30,90,230,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_44px_-20px_rgba(30,90,230,0.45)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200';
        return onSelect ? (
          <button key={direktorat} type="button" className={cls} onClick={() => onSelect(direktorat)}>
            {body}
          </button>
        ) : (
          <Link key={direktorat} to={`/ruang-kerja/program/${direktorat}?period=${period}`} className={cls}>
            {body}
          </Link>
        );
      })}
      </div>
    </div>
  );
};
