// Milik Jalur B. Dipakai Jalur A (halaman pilih ruang kerja, 2a) dan Jalur E (Beranda).
// PROPS FINAL (Tahap 0): jangan diubah tanpa koordinasi. Isi tampilan boleh diubah Jalur B.
import React from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { useAccess } from '../../../hooks/useAccess';
import type { Direktorat } from '../../../types/access';
import type { Period } from '../../../types/common';
import type { ProgramQueueSummaryItem } from '../../../types/programQueue';

export interface ProgramQueueCardsProps {
  /**
   * Ringkasan per direktorat dari GET /api/program-queue/summary.
   * Bila tidak diisi, komponen menampilkan direktorat dari /api/me/access tanpa angka
   * (Jalur B akan memuat ringkasan sendiri lewat useProgramQueueSummary).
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
 * Tahap 0: placeholder tanpa angka (endpoint ringkasan menjawab 501 sampai Jalur B selesai).
 */
export const ProgramQueueCards: React.FC<ProgramQueueCardsProps> = ({ items, variant = 'full', onSelect, className = '' }) => {
  const { access } = useAccess();
  const direktorats: Direktorat[] = items ? items.map((i) => i.direktorat) : access?.program_queue_direktorats ?? [];
  if (direktorats.length === 0) return null;

  return (
    <div className={`grid gap-3 ${variant === 'full' ? 'sm:grid-cols-2 xl:grid-cols-3' : ''} ${className}`}>
      {direktorats.map((direktorat) => {
        const counts = items?.find((i) => i.direktorat === direktorat)?.counts;
        const body = (
          <>
            <span className="flex items-center gap-2 text-base font-extrabold">
              <ClipboardList className="h-5 w-5 shrink-0" />
              Update Program {NAMES[direktorat]}
            </span>
            <span className="mt-1 block text-xs text-blue-100">
              {counts
                ? `${counts.overdue_stages ?? 0} tahap overdue · ${counts.due_stages ?? 0} jatuh tempo · ${counts.pencairan_need_action ?? 0} pencairan perlu tindak lanjut`
                : 'Antrean tahapan, proposal, dan pencairan direktorat ini'}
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
          <Link key={direktorat} to={`/ruang-kerja/program/${direktorat}`} className={cls}>
            {body}
          </Link>
        );
      })}
    </div>
  );
};
