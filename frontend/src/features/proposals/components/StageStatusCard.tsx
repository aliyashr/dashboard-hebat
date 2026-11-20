import React from 'react';
import { LoadingState } from '../../../components/ui/QueryState';
import type { ProposalSummary } from '../../../types/api';

type StageStat = ProposalSummary['stage_stats'][number];

/**
 * Label tampilan enam tahap proposal sesuai urutan master (scope PROPOSAL, order naik).
 * Definisi tahap tetap dari backend; tahap di luar daftar memakai nama dari backend.
 */
const STAGE_LABELS = [
  'Kontrak Pendanaan',
  'Pencairan Tahap 1 (70%)',
  'Pelaksanaan Program',
  'Laporan Kemajuan & Monitoring',
  'Pencairan Tahap 2 (30%)',
  'Laporan Akhir',
];

const NAVY = 'text-[#0b2447]';

/**
 * Satu tahap = 4 baris subgrid (nomor, label, jumlah, satuan), sehingga baris
 * jumlah semua tahap sejajar walau panjang label berbeda.
 */
const StageNode: React.FC<{ stage: StageStat; index: number }> = ({ stage, index }) => (
  <li
    className="row-span-4 grid min-w-0 grid-rows-subgrid justify-items-center px-1.5 text-center"
    title={`${stage.tahap}: ${stage.berjalan} sedang berjalan, ${stage.selesai} selesai`}
  >
    <span className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-base font-bold text-brand-600 ring-4 ring-white">
      {index + 1}
    </span>
    <span className={`mt-3 self-start text-sm font-semibold leading-snug ${NAVY}`}>
      {STAGE_LABELS[index] ?? stage.tahap}
    </span>
    <span className={`mt-2 text-2xl font-bold leading-none tabular-nums ${NAVY}`}>{stage.berjalan}</span>
    <span className="mt-1 text-xs text-slate-500">proposal</span>
  </li>
);

/** Card "Status Proposal per Tahap": timeline horizontal, jumlah proposal yang sedang berada di tiap tahap. */
export const StageStatusCard: React.FC<{ stages: ProposalSummary['stage_stats']; isLoading: boolean }> = ({
  stages,
  isLoading,
}) => {
  const ordered = [...stages].sort((a, b) => a.order - b.order);
  // Garis berjalan dari pusat lingkaran pertama ke pusat lingkaran terakhir.
  const lineInset = ordered.length ? `${100 / (ordered.length * 2)}%` : '0';

  return (
    <div className="min-w-0 panel panel-accent bg-white p-5 sm:p-6">
      <div className="border-b border-slate-200 pb-4">
        <h3 className="text-xl font-semibold tracking-tight text-[#0b2447]">Status Proposal per Tahap</h3>
        <p className="text-sm text-slate-500">Jumlah proposal yang sedang berada di tiap tahap</p>
      </div>
      {isLoading && <LoadingState />}
      {!isLoading && ordered.length === 0 && (
        <p className="py-8 text-center text-sm text-slate-500">Belum ada data status proposal.</p>
      )}
      {!isLoading && ordered.length > 0 && (
        <div className="-mx-1 overflow-x-auto pb-1 pt-5">
          <div className="relative min-w-[560px]">
            <span
              aria-hidden="true"
              className="absolute top-6 h-0.5 -translate-y-1/2 bg-brand-300"
              style={{ left: lineInset, right: lineInset }}
            />
            <ol
              className="grid grid-rows-[auto_auto_auto_auto]"
              style={{ gridTemplateColumns: `repeat(${ordered.length}, minmax(0, 1fr))` }}
              aria-label="Timeline status proposal per tahap"
            >
              {ordered.map((stage, index) => (
                <StageNode key={stage.stage_id} stage={stage} index={index} />
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
