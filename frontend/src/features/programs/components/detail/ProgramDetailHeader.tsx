import React from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import type { ProgramListItem } from '../../../../types/api';

export const ProgramDetailHeader: React.FC<{
  program: ProgramListItem;
  canEdit: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}> = ({ program, canEdit, onEdit, onDelete, onClose }) => (
  <div className="p-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
    <div className="space-y-1">
      <div className="flex items-center gap-2">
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

      <h2 className="text-xl font-extrabold text-slate-900">
        {program.nama_program}
      </h2>

      {program.deskripsi && (
        <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
          {program.deskripsi}
        </p>
      )}
    </div>

    <div className="flex items-center gap-2 shrink-0">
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

      <button
        onClick={onClose}
        aria-label="Tutup"
        className="w-9 h-9 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  </div>
);