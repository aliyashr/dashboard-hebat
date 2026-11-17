import React, { useState } from 'react';
import { CalendarCheck, CalendarClock, Download, FileCheck } from 'lucide-react';
import { ProtectedFileLink } from '../../../../components/ui/ProtectedFileLink';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useProgramStages } from '../../../../hooks/queries';
import { formatIndoDate, todayISO } from '../../../../lib/format';
import { getStageStatus, type StageStatus } from '../../../../lib/stageStatus';
import type { ProgramListItem, ProgramStage } from '../../../../types/api';

type Filter = 'ALL' | 'TODO' | 'DONE';

/** Warna titik, label status, dan catatan singkat (hanya bila perlu perhatian). */
function describe(stage: ProgramStage, s: StageStatus) {
  if (s.isCompleted) {
    return s.isLateCompleted
      ? { dot: 'bg-amber-500 text-white', badge: 'bg-amber-100 text-amber-800', label: 'Selesai terlambat', note: stage.planned_end ? `Selesai melewati target ${formatIndoDate(stage.planned_end)}.` : null }
      : { dot: 'bg-emerald-500 text-white', badge: 'bg-emerald-50 text-emerald-700', label: 'Selesai', note: null };
  }
  if (s.isOverdue) return { dot: 'bg-rose-500 text-white', badge: 'bg-rose-100 text-rose-700', label: 'Overdue', note: 'Sudah melewati target dan belum tercatat selesai.' };
  if (s.isCurrent) return { dot: 'bg-blue-600 text-white', badge: 'bg-blue-100 text-blue-700', label: 'Sedang berjalan', note: null };
  return { dot: 'bg-slate-200 text-slate-600', badge: 'bg-slate-100 text-slate-500', label: 'Belum mulai', note: null };
}

const StageRow: React.FC<{ stage: ProgramStage; today: string; isLast: boolean }> = ({ stage, today, isLast }) => {
  const status = getStageStatus(stage, today);
  const d = describe(stage, status);
  const doc = status.isCompleted ? stage.attached_document : null;
  const revised = stage.is_revised && stage.revision_reason ? `Target direvisi: ${stage.revision_reason}` : null;

  return (
    <li className="relative flex gap-4 pb-4 last:pb-0">
      {!isLast && <span aria-hidden="true" className="absolute left-[17px] top-10 h-[calc(100%-2.5rem)] w-0.5 rounded bg-slate-200" />}
      <span className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ring-4 ring-[#eef3fb] ${d.dot}`}>
        {status.isCompleted ? '✓' : stage.stage_no}
      </span>
      <div className={`min-w-0 flex-1 rounded-[22px] bg-white px-5 py-4 shadow-sm ${status.isOverdue ? 'ring-2 ring-rose-200' : status.isCurrent ? 'ring-2 ring-blue-200' : ''}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-[16px] font-semibold leading-snug text-[#0b2447]">{stage.stage_name}</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              Tahap {stage.stage_no}{stage.category ? ` · ${stage.category}` : ''}
              {stage.is_custom && <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700">Tahap tambahan</span>}
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${d.badge}`}>{d.label}</span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <CalendarClock className="h-4 w-4 text-blue-600" />
            Target <strong className="font-semibold text-slate-800">{stage.planned_end ? formatIndoDate(stage.planned_end) : '-'}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <CalendarCheck className={`h-4 w-4 ${status.isCompleted ? 'text-emerald-600' : 'text-slate-400'}`} />
            {stage.actual_end
              ? <>Selesai <strong className="font-semibold text-emerald-700">{formatIndoDate(stage.actual_end)}</strong></>
              : <span className="text-slate-400">Belum selesai</span>}
          </span>
          {doc && (
            <ProtectedFileLink
              url={doc.url}
              fileName={doc.file_name}
              aria-label={`Unduh ${doc.file_name}`}
              className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800 transition hover:bg-emerald-100"
            >
              <FileCheck className="h-4 w-4 shrink-0" />
              <span className="truncate" title={doc.file_name}>{doc.file_name}</span>
              <Download className="h-4 w-4 shrink-0" />
            </ProtectedFileLink>
          )}
          {status.isCompleted && !doc && <span className="text-sm text-amber-600">Belum ada berkas bukti</span>}
        </div>

        {(d.note || revised) && (
          <p className={`mt-3 rounded-2xl px-4 py-2.5 text-sm ${status.isOverdue ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-800'}`}>
            {[d.note, revised].filter(Boolean).join(' ')}
          </p>
        )}
      </div>
    </li>
  );
};

/** Timeline tahapan pada detail program: satu kolom, ringkasan status, dan filter. */
export const ProgramTimelineTab: React.FC<{ program: ProgramListItem }> = ({ program }) => {
  const today = todayISO();
  const stagesQuery = useProgramStages(program.id);
  const stages = stagesQuery.data ?? [];
  const [filter, setFilter] = useState<Filter>('ALL');

  const withStatus = stages.map((stage) => ({ stage, status: getStageStatus(stage, today) }));
  const done = withStatus.filter(({ status }) => status.isCompleted).length;
  const overdue = withStatus.filter(({ status }) => status.isOverdue).length;
  const current = withStatus.find(({ status }) => status.isCurrent)?.stage;
  const progress = stages.length ? Math.round((done / stages.length) * 100) : 0;
  const shown = withStatus.filter(({ status }) => filter === 'ALL' || (filter === 'DONE' ? status.isCompleted : !status.isCompleted));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold tracking-tight text-[#0b2447]">Tahapan program</h2>
          <p className="mt-1 text-[15px] text-slate-500">
            {current ? <>Sedang di tahap <strong className="font-semibold text-slate-700">{current.stage_no}. {current.stage_name}</strong>.</> : 'Rancangan, realisasi, dan berkas bukti setiap tahapan.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-2xl bg-[#e3eefd] px-4 py-2 text-center"><span className="block text-xl font-semibold text-[#0b2447]">{progress}%</span><span className="block text-xs text-slate-500">progres</span></span>
          <span className="rounded-2xl bg-emerald-50 px-4 py-2 text-center"><span className="block text-xl font-semibold text-emerald-700">{done}/{stages.length}</span><span className="block text-xs text-slate-500">tahap selesai</span></span>
          {overdue > 0 && <span className="rounded-2xl bg-rose-50 px-4 py-2 text-center"><span className="block text-xl font-semibold text-rose-700">{overdue}</span><span className="block text-xs text-slate-500">overdue</span></span>}
        </div>
      </div>

      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-blue-600 transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>

      <div className="inline-flex rounded-2xl bg-[#eef3fb] p-1.5" role="group" aria-label="Saring tahapan">
        {([['ALL', 'Semua'], ['TODO', 'Belum selesai'], ['DONE', 'Selesai']] as const).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}
            className={`rounded-xl px-4 py-2 text-sm transition ${filter === value ? 'bg-[#0b2447] font-semibold text-white' : 'font-medium text-slate-600 hover:bg-white'}`}>
            {label}
          </button>
        ))}
      </div>

      {stagesQuery.isLoading && <LoadingState label="Memuat tahapan program..." />}
      {stagesQuery.isError && <ErrorState error={stagesQuery.error} onRetry={() => stagesQuery.refetch()} />}

      {!stagesQuery.isLoading && !stagesQuery.isError && (
        stages.length === 0 ? (
          <p className="rounded-3xl bg-[#eef3fb] px-5 py-10 text-center text-[15px] text-slate-500">Belum ada tahapan untuk program ini.</p>
        ) : shown.length === 0 ? (
          <p className="rounded-3xl bg-[#eef3fb] px-5 py-8 text-center text-[15px] text-slate-500">Tidak ada tahapan pada filter ini.</p>
        ) : (
          <ol className="rounded-[28px] bg-[#eef3fb] p-4 sm:p-5">
            {shown.map(({ stage }, index) => (
              <StageRow key={stage.schedule_id} stage={stage} today={today} isLast={index === shown.length - 1} />
            ))}
          </ol>
        )
      )}
    </div>
  );
};
