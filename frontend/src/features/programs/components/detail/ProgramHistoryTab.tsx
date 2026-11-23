import React, { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useProgramHistory } from '../../hooks/useProgramRead';

const LABELS: Record<string, string> = { STAGE_MOVE: 'Pindah tahap', REVISION: 'Revisi / NCE', IMPORT: 'Impor', ARCHIVE: 'Arsip', ACTIVITY: 'Aktivitas' };
const formatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export const ProgramHistoryTab: React.FC<{ programId: string }> = ({ programId }) => {
  const query = useProgramHistory(programId);
  const [revisionOnly, setRevisionOnly] = useState(false);
  if (query.isLoading) return <LoadingState label="Memuat riwayat..." />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  const items = (query.data ?? []).filter((item) => !revisionOnly || item.kind === 'REVISION');
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-base font-extrabold text-slate-900">Riwayat program</h2><label className="flex items-center gap-2 text-xs font-bold text-slate-600"><input type="checkbox" checked={revisionOnly} onChange={(event) => setRevisionOnly(event.target.checked)} />Hanya revisi / NCE</label></div>
    {!items.length && <EmptyState label={revisionOnly ? "Belum ada revisi jadwal (NCE) di program ini. Hapus centang untuk melihat semua riwayat." : "Belum ada perpindahan tahap atau revisi yang tercatat untuk program ini."} className="px-4 text-center" />}
    <ol className="space-y-3">{items.map((item, index) => <li key={`${item.kind}:${item.at}:${index}`} className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-lg bg-blue-50 px-2 py-1 text-xs font-bold text-blue-800">{LABELS[item.kind]}</span><time dateTime={item.at} className="text-xs text-slate-500">{formatter.format(new Date(item.at))} WIB</time></div>
      <p className="mt-3 text-sm font-semibold text-slate-900">{item.summary}</p><p className="mt-1 text-xs text-slate-500">{item.actor?.name ?? 'Sistem'}</p>
      {item.reason && <p className="mt-3 rounded-lg border border-amber-100 bg-amber-50 p-3 text-sm text-amber-900"><strong>Alasan NCE:</strong> {item.reason}</p>}
    </li>)}</ol>
  </div>;
};
