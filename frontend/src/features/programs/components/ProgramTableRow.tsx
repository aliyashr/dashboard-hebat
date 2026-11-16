import React from 'react';
import { Eye } from 'lucide-react';
import { formatRupiah } from '../../../lib/format';
import type { ProgramListItem } from '../../../types/api';
import { ProgramStatusBadge } from './ProgramStatusBadge';
import { Link } from 'react-router-dom';
import { useAccess } from '../../../hooks/useAccess';

const progressColor = (prog: ProgramListItem) =>
  prog.progress_percentage === 100 ? 'bg-emerald-500' : prog.is_overdue ? 'bg-red-500' : 'bg-blue-600';

export const ProgramTableRow: React.FC<{
  program: ProgramListItem;
  index: number;
  onOpen: (program: ProgramListItem) => void;
  onPreview?: (program: ProgramListItem) => void;
  queueCounts?: { overdue_stages: number; due_stages: number };
}> = ({ program: prog, index, onOpen, onPreview, queueCounts }) => {
  const { access } = useAccess();
  const queueAllowed = access?.program_queue_direktorats.includes(prog.direktorat as never);
  const queueText = queueCounts ? `${queueCounts.due_stages + queueCounts.overdue_stages} (${queueCounts.overdue_stages} overdue)` : '-';
  return <tr data-program-id={prog.id} onClick={() => onOpen(prog)} className="hover:bg-blue-50/60 transition-colors cursor-pointer group">
    <td className="min-w-[240px] px-4 py-4">
      <div className="font-bold text-slate-900 text-base group-hover:text-blue-700 transition-colors">
        <span className="mr-2 text-xs text-slate-400">{index + 1}.</span>{prog.nama_program}
      </div>
      {prog.deskripsi && <div className="text-slate-500 text-[14px] line-clamp-1 mt-0.5">{prog.deskripsi}</div>}
      {prog.is_overdue && (
        <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-red-100 text-red-700 text-[14px] font-bold">
          Overdue
        </span>
      )}
      <p className="mt-2 whitespace-nowrap text-xs font-semibold text-slate-600">Anggaran {formatRupiah(prog.total_anggaran)}</p>
      <div className="mt-2 max-w-52 space-y-1"><span className="text-xs text-slate-500">Progres {prog.progress_percentage}%</span><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${progressColor(prog)}`} style={{ width: `${prog.progress_percentage}%` }} /></div></div>
    </td>
    <td className="px-4 py-4">
      <span className="inline-block rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
        {prog.direktorat}
      </span>
    </td>
    <td className="px-4 py-4">
      <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-xs border border-slate-200">
        {prog.sumber_dana}
      </span>
    </td>
    <td className="px-4 py-4">
      {prog.tahap_aktif?.nama ? `${prog.tahap_aktif.nomor}. ${prog.tahap_aktif.nama}` : '-'}
    </td>
    <td className="px-4 py-4"><ProgramStatusBadge status={prog.status} activeStage={null} /></td>
    <td className="px-4 py-4 font-bold tabular-nums">{prog.serapan_percent === undefined ? '-' : `${prog.serapan_percent}%`}<span className="mt-1 block whitespace-nowrap text-xs font-normal text-slate-500">{prog.total_realisasi === undefined ? '' : formatRupiah(prog.total_realisasi)}</span></td>
    <td className="px-4 py-4" data-queue-indicator>{queueAllowed && queueCounts ? <Link onClick={(event) => event.stopPropagation()} className="font-bold text-blue-700 underline underline-offset-2" to={`/ruang-kerja/program/${prog.direktorat}?program=${prog.id}`}>{queueText}</Link> : <span>{queueText}</span>}</td>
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
      {onPreview && <button type="button" onClick={(event) => { event.stopPropagation(); onPreview(prog); }} className="mt-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600">Ringkasan</button>}
    </td>
  </tr>;
};
