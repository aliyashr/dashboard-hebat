import React from 'react';
import { Save, Trash2 } from 'lucide-react';
import type { StageMaster } from '../../../../types/api';
import { StageOptions } from './StageOptions';

/** Bar aksi massal: pilih semua, jumlah terpilih, hapus, tahap tujuan, tombol terapkan. */
export const BulkActionBar: React.FC<{
  selectedCount: number;
  allSelected: boolean;
  hasProposals: boolean;
  onToggleAll: () => void;
  onDelete: () => void;
  deleteDisabled?: boolean;
  stages: StageMaster[];
  stageId: number | '';
  onStageChange: (id: number) => void;
  busy: boolean;
  saving: boolean;
  onApply: () => void;
  /** Tombol hapus (arsip) hanya untuk PROPOSAL_UPLOAD. Default true. */
  canDelete?: boolean;
  /** Kontrol pindah tahap massal hanya untuk PROPOSAL_STAGE_UPDATE. Default true. */
  canMove?: boolean;
}> = ({
  selectedCount,
  allSelected,
  hasProposals,
  onToggleAll,
  onDelete,
  deleteDisabled = false,
  stages,
  stageId,
  onStageChange,
  busy,
  saving,
  onApply,
  canDelete = true,
  canMove = true,
}) => {
  const canApply = selectedCount > 0 && !busy;

  return (
    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
      {/* Kelompok pilih + hapus */}
      <div className="flex items-center">
        <button
          onClick={onToggleAll}
          disabled={!hasProposals}
          className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition disabled:opacity-50"
        >
          {allSelected ? 'Batal Pilih Semua' : 'Pilih Semua Proposal'}
        </button>

        <span className="px-3 text-xs font-semibold text-slate-500">
          <strong className="text-blue-700">{selectedCount}</strong> proposal dipilih
        </span>

        {canDelete && (
        <button
          type="button"
          onClick={onDelete}
          disabled={deleteDisabled}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-red-300 text-xs font-bold text-red-700 hover:bg-red-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Hapus Proposal
        </button>
        )}
      </div>

      {/* Kelompok update tahap */}
      {canMove && (
      <div className="flex items-center gap-2">
        <select
          value={stageId}
          onChange={(e) => onStageChange(Number(e.target.value))}
          className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <StageOptions stages={stages} />
        </select>

        <button
          onClick={onApply}
          disabled={!canApply}
          className={`px-4 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm ${
            canApply
              ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Menyimpan...' : 'Terapkan Massal'}
        </button>
      </div>
      )}
    </div>
  );
};