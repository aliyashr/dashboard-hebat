import React from 'react';
import { Link } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { formatRupiah } from '../../../lib/format';
import type { ProgramListItem } from '../../../types/api';
import { ProgramStatusBadge } from './ProgramStatusBadge';
import { useAccess } from '../../../hooks/useAccess';

/** Warna aksen per fase (garis tipis di kiri baris) — senada dengan lencana fase. */
const ACCENT: Record<string, string> = { Perumusan: 'bg-blue-200', Pelaksanaan: 'bg-blue-500', Selesai: 'bg-[#0b2447]' };

const progressColor = (prog: ProgramListItem) =>
  prog.is_overdue ? 'bg-rose-400' : prog.progress_percentage === 100 ? 'bg-[#0b2447]' : 'bg-blue-500';

export const ProgramTableRow: React.FC<{
  program: ProgramListItem;
  index: number;
  onOpen: (program: ProgramListItem) => void;
  onPreview?: (program: ProgramListItem) => void;
  queueCounts?: { overdue_stages: number; due_stages: number };
}> = ({ program: prog, index, onOpen, onPreview, queueCounts }) => {
  const { access } = useAccess();
  const queueAllowed = access?.program_queue_direktorats.includes(prog.direktorat as never);
  const queueTotal = queueCounts ? queueCounts.due_stages + queueCounts.overdue_stages : 0;
  const queueText = queueCounts ? `${queueTotal} perlu update · ${queueCounts.overdue_stages} overdue` : '-';
  const queueTone = !queueCounts ? 'text-slate-400'
    : queueCounts.overdue_stages ? 'bg-rose-50 text-rose-700'
    : queueTotal ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500';
  const serapan = prog.serapan_percent ?? 0;

  return (
    <tr data-program-id={prog.id} onClick={() => onOpen(prog)} className="group cursor-pointer transition-colors hover:bg-[#f6f9fe]">
      <td className="min-w-[300px] px-5 py-4 align-top">
        <div className="flex gap-3">
          <span aria-hidden="true" className={`mt-1 w-1 shrink-0 self-stretch rounded-full ${ACCENT[prog.status] ?? 'bg-slate-200'}`} />
          <div className="min-w-0">
            <p className="text-[16px] font-semibold leading-snug text-[#0b2447] transition-colors group-hover:text-blue-700">
              <span className="mr-1.5 text-sm font-medium text-slate-400">{index + 1}.</span>{prog.nama_program}
            </p>
            {prog.deskripsi && <p className="mt-0.5 line-clamp-1 text-sm text-slate-500">{prog.deskripsi}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="rounded-full bg-[#eef3fb] px-2.5 py-0.5 font-semibold text-[#0b2447]">{prog.direktorat}</span>
              <span className="rounded-full px-2.5 py-0.5 font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">{prog.sumber_dana}</span>
              <span className="text-slate-500">Anggaran {formatRupiah(prog.total_anggaran)}</span>
              {prog.is_overdue && <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700">Overdue</span>}
            </div>
          </div>
        </div>
      </td>
      <td className="min-w-[200px] px-4 py-4 align-top">
        <p className="text-sm font-medium text-slate-700">{prog.tahap_aktif?.nama ? `${prog.tahap_aktif.nomor}. ${prog.tahap_aktif.nama}` : '-'}</p>
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${progressColor(prog)}`} style={{ width: `${prog.progress_percentage}%` }} /></div>
          <span className="text-xs text-slate-500">{prog.progress_percentage}%</span>
        </div>
      </td>
      <td className="px-4 py-4 align-top"><ProgramStatusBadge status={prog.status} activeStage={null} /></td>
      <td className="min-w-[140px] px-4 py-4 align-top">
        {prog.serapan_percent === undefined ? <span className="text-slate-400">-</span> : (
          <>
            <p className="text-sm font-semibold tabular-nums text-[#0b2447]">{prog.serapan_percent}%</p>
            <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-500" style={{ width: `${Math.min(100, serapan)}%` }} /></div>
            <p className="mt-1 whitespace-nowrap text-xs text-slate-500">{prog.total_realisasi === undefined ? '' : formatRupiah(prog.total_realisasi)}</p>
          </>
        )}
      </td>
      <td className="px-4 py-4 align-top" data-queue-indicator>
        {queueAllowed && queueCounts ? (
          <Link onClick={(event) => event.stopPropagation()} className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition hover:brightness-95 ${queueTone}`} to={`/ruang-kerja/program/${prog.direktorat}?program=${prog.id}`}>{queueText}</Link>
        ) : <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${queueTone}`}>{queueText}</span>}
      </td>
      <td className="px-4 py-4 text-center align-top">
        <div className="flex flex-col items-center gap-1.5">
          <button
            onClick={(e) => { e.stopPropagation(); onOpen(prog); }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0b2447] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Eye className="h-3.5 w-3.5" />
            Detail
          </button>
          {onPreview && <button type="button" onClick={(event) => { event.stopPropagation(); onPreview(prog); }} className="rounded-full px-3 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700">Ringkasan</button>}
        </div>
      </td>
    </tr>
  );
};
