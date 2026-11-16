// Milik Jalur B. Dipakai Jalur A (halaman pilih ruang kerja, 2a) dan Jalur E (Beranda).
// PROPS FINAL (Tahap 0): jangan diubah tanpa koordinasi. Isi tampilan boleh diubah Jalur B.
import React from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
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
      {items === undefined && query.isError && <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">Ringkasan belum dapat dimuat.<button type="button" onClick={() => void query.refetch()} className="shrink-0 font-bold underline">Coba lagi</button></div>}
      <div className={`grid gap-3 ${variant === 'full' ? 'sm:grid-cols-2 xl:grid-cols-3' : ''}`}>
      {direktorats.map((direktorat) => {
        const counts = summaries?.find((i) => i.direktorat === direktorat)?.counts;
        const metrics = counts ? [
          counts.overdue_stages !== null ? `${counts.overdue_stages} tahap overdue` : null,
          counts.due_stages !== null ? `${counts.due_stages} jatuh tempo` : null,
          counts.proposals_need_move !== null ? `${counts.proposals_need_move} proposal perlu pindah tahap` : null,
          counts.pencairan_need_action !== null ? `${counts.pencairan_need_action} pencairan perlu tindak lanjut` : null,
        ].filter(Boolean) : [];
        const body = (
          <>
            <span className="flex items-center gap-2 text-base font-extrabold">
              <ClipboardList className="h-5 w-5 shrink-0" />
              Update Program {NAMES[direktorat]}
            </span>
            <span className="mt-1 block text-xs text-blue-100">
              {counts ? metrics.join(' · ') : query.isError ? 'Buka antrean untuk melihat detail' : 'Memuat ringkasan...'}
            </span>
          </>
        );
        const cls =
          'block rounded-2xl bg-gradient-to-r from-[#17389a] to-[#2557ce] px-5 py-4 text-left text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400';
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
