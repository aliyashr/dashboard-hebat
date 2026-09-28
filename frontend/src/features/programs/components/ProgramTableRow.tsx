import React from 'react';
import { AlertTriangle, Eye } from 'lucide-react';
import { formatRupiah } from '../../../lib/format';
import type { ProgramListItem } from '../../../types/api';
import { ProgramStatusBadge } from './ProgramStatusBadge';

const progressColor = (prog: ProgramListItem) =>
  prog.progress_percentage === 100 ? 'bg-emerald-500' : prog.is_overdue ? 'bg-red-500' : 'bg-blue-600';

export const ProgramTableRow: React.FC<{
  program: ProgramListItem;
  index: number;
  onOpen: (program: ProgramListItem) => void;
}> = ({ program: prog, index, onOpen }) => (
  <tr onClick={() => onOpen(prog)} className="hover:bg-blue-50/60 transition-colors cursor-pointer group">
    <td className="px-4 py-4 text-center font-bold text-slate-400">{index + 1}</td>
    <td className="px-4 py-4">
      <div className="font-bold text-slate-900 text-base group-hover:text-blue-700 transition-colors">
        {prog.nama_program}
      </div>
      {prog.deskripsi && <div className="text-slate-500 text-xs line-clamp-1 mt-0.5">{prog.deskripsi}</div>}
      {prog.is_overdue && (
        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
          <AlertTriangle className="w-3 h-3" />
          Overdue{prog.tahap_aktif ? ` di Tahap ${prog.tahap_aktif.nomor}: ${prog.tahap_aktif.nama}` : ''}
        </span>
      )}
    </td>
    <td className="px-4 py-4">
      <span className="inline-block px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold text-xs border border-blue-200">
        {prog.direktorat}
      </span>
    </td>
    <td className="px-4 py-4">
      <span className="inline-block px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-semibold text-xs border border-purple-200">
        {prog.sumber_dana}
      </span>
    </td>
    <td className="px-4 py-4 font-bold text-slate-800">{formatRupiah(prog.total_anggaran)}</td>
    <td className="px-4 py-4">
      <ProgramStatusBadge status={prog.status} activeStage={prog.tahap_aktif} />
    </td>
    <td className="px-4 py-4">
      <div className="space-y-1">
        <div className="flex justify-between text-xs font-semibold text-slate-600">
          <span>{prog.progress_percentage}%</span>
        </div>
        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${progressColor(prog)}`} style={{ width: `${prog.progress_percentage}%` }}></div>
        </div>
      </div>
    </td>
    <td className="px-4 py-4 text-center">
      <button
        onClick={(e) => {
          e.stopPropagation();
          onOpen(prog);
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-[#174699] font-semibold text-sm shadow-sm transition hover:bg-[#102f78] hover:text-white"
      >
        <Eye className="w-3.5 h-3.5" />
        Detail
      </button>
    </td>
  </tr>
);
