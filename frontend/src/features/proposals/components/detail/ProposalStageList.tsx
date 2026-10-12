import React from 'react';
import { Clock3 } from 'lucide-react';
import { EmptyState } from '../../../../components/ui/QueryState';
import { formatIndoDate } from '../../../../lib/format';
import type { ProposalDetail } from '../../../../types/api';

type Stage = ProposalDetail['tahapan'][number];

const StageRow: React.FC<{ stage: Stage; index: number }> = ({ stage: stg, index }) => {
  const done = stg.status === 'Selesai';
  const active = stg.status === 'Aktif';
  const statusLabel = done ? 'Selesai' : active ? 'Sedang berjalan' : 'Belum mulai';
  const rowClass = done
    ? 'bg-emerald-50/50 border-emerald-200 text-slate-800'
    : active
    ? 'bg-blue-50/60 border-blue-300 text-slate-800'
    : 'bg-slate-50 border-slate-100 text-slate-400';
  const dotClass = done ? 'bg-emerald-500 text-white' : active ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500';

  return (
    <div className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${rowClass}`}>
      <div className="flex items-center gap-2">
        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${dotClass}`}>
          {done ? '✓' : index + 1}
        </span>
        <span className="font-semibold leading-relaxed text-xs">{stg.nama_tahap}</span>
      </div>
      <span title={statusLabel} className="block min-w-0 max-w-[45%] truncate whitespace-nowrap text-right text-[11px] font-bold leading-relaxed sm:max-w-[55%]">
        {statusLabel}
        {stg.actual_end ? ` • ${formatIndoDate(stg.actual_end)}` : ''}
      </span>
    </div>
  );
};

export const ProposalStageList: React.FC<{ stages: Stage[] }> = ({ stages }) => (
  <div className="space-y-3">
    <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
      <Clock3 className="w-4 h-4 text-emerald-600" />
      Tahapan Pelaksanaan
    </h4>
    <div className="space-y-3">
      {stages.map((stg, i) => (
        <StageRow key={stg.stage_id} stage={stg} index={i} />
      ))}
      {stages.length === 0 && <EmptyState label="Tahapan belum tersedia." />}
    </div>
  </div>
);
