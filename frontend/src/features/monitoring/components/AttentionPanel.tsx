import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useMonitoringAttention } from '../../../hooks/queries/monitoring';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import { PENCAIRAN_LABELS } from '../../../lib/format';
import type { MonitoringAttentionItem, MonitoringAttentionKind, MonitoringParams } from '../../../types/monitoring';

export const ATTENTION_LABELS: Record<MonitoringAttentionKind, string> = { overdue_stages: 'Tahapan program overdue', late_tasks: 'Tugas terlambat', late_milestones: 'Milestone lewat target', returned_pencairan: 'Pencairan dikembalikan' };

function itemDetails(item: MonitoringAttentionItem) {
  if ('schedule_id' in item) return { key: item.schedule_id, title: item.program_name, text: `${item.stage_no}. ${item.stage_name} · Target ${item.planned_end} · Lewat ${item.days_late} hari`, to: `/program/${item.program_id}?tab=timeline` };
  if ('program_id' in item) return { key: `${item.id}:${item.tahap}`, title: item.judul_riset, text: `${item.program_name} · ${item.tahap === 'TAHAP_1' ? 'Tahap I' : 'Tahap II'} · ${PENCAIRAN_LABELS[item.status]}${item.catatan ? ` · ${item.catatan}` : ''}`, to: `/program?tab=proposal&program_id=${encodeURIComponent(item.program_id)}` };
  if ('target_date' in item) return { key: item.id, title: item.title, text: `Target ${item.target_date} · ${item.progress.done}/${item.progress.total} tugas selesai`, to: `/ruang-kerja/tim/${item.unit_id}?tab=milestone` };
  return { key: item.id, title: item.title, text: `${item.pic.name} · Tenggat ${item.due_date}`, to: `/ruang-kerja/tim/${item.unit_id}?period=all&task=${encodeURIComponent(item.id)}` };
}

export const AttentionPanel: React.FC<{ kind: MonitoringAttentionKind; params: MonitoringParams; onClose: () => void }> = ({ kind, params, onClose }) => {
  const query = useMonitoringAttention(kind, params);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    return () => { dialog.current?.close(); active?.focus(); };
  }, []);
  return <dialog ref={dialog} onCancel={(event) => { event.preventDefault(); onClose(); }} aria-labelledby="monitoring-attention-title" className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-xl border-0 bg-white p-0 shadow-2xl backdrop:bg-slate-900/40">
    <div className="flex h-full flex-col"><div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5"><div><h2 id="monitoring-attention-title" className="font-bold text-slate-900">{ATTENTION_LABELS[kind]}</h2><p className="mt-1 text-xs text-slate-500">{query.data ? `${query.data.length} item dalam cakupan ini` : 'Rincian perhatian'}</p></div><button type="button" onClick={onClose} aria-label="Tutup rincian" className="rounded-lg p-2 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
      <div className="flex-1 overflow-y-auto p-5">{query.isPending ? <LoadingState /> : query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : !query.data?.length ? <EmptyState label="Tidak ada item yang perlu perhatian." /> : <ul className="space-y-3">{query.data.map((item) => { const row = itemDetails(item); return <li key={row.key} className="rounded-xl border border-slate-200 p-4"><h3 className="text-sm font-bold text-slate-800">{row.title}</h3><p className="mt-2 text-xs leading-relaxed text-slate-500">{row.text}</p><Link to={row.to} className="mt-3 inline-block text-xs font-bold text-blue-700">Buka detail →</Link></li>; })}</ul>}</div>
    </div>
  </dialog>;
};
