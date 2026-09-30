import React from 'react';
import { ArrowLeft, Pencil, Trash2, Upload } from 'lucide-react';
import type { ProgramListItem } from '../../../../types/api';

export const ProgramDetailHeader: React.FC<{
  program: ProgramListItem;
  canEdit: boolean;
  canRelease: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onRelease: () => void;
  onBack: () => void;
}> = ({
  program,
  canEdit,
  canRelease,
  onEdit,
  onDelete,
  onRelease,
  onBack,
}) => (
  <div className="p-6 pr-12 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
    <div className="space-y-1 min-w-0">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke daftar program"
          className="w-9 h-9 shrink-0 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-700 text-xs font-bold">
            {program.direktorat}
          </span>

          <span className="px-2.5 py-0.5 rounded-lg bg-purple-100 text-purple-700 text-xs font-bold">
            {program.sumber_dana}
          </span>

          <span className="text-xs font-semibold text-slate-500">
            TA {program.tahun_pelaksanaan}
          </span>
        </div>
      </div>

      <div className="pl-12">
        <h2 className="text-xl font-extrabold text-slate-900">
          {program.nama_program}
        </h2>

        {program.deskripsi && (
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            {program.deskripsi}
          </p>
        )}
      </div>
    </div>

    <div className="flex items-center gap-2 shrink-0">
      <div className="flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          {canEdit && (
            <>
              <button
                onClick={onEdit}
                className="px-3 py-2 rounded-xl bg-white border border-blue-300 text-blue-700 hover:bg-blue-50 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit Detail
              </button>

              <button
                onClick={onDelete}
                className="px-3 py-2 rounded-xl bg-white border border-red-300 text-red-700 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onRelease}
          disabled={!canRelease}
          className={
            canRelease
              ? 'inline-flex items-center gap-1.5 rounded-xl border border-[#00d900] bg-[#39d573] px-3.5 py-2 text-xs font-bold text-slate-900 shadow-sm transition hover:bg-[#2fc466] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500'
              : 'inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-400 cursor-not-allowed'
          }
        >
          <Upload className="w-3.5 h-3.5" />
          Rilis Program
        </button>
      </div>
    </div>
  </div>
);