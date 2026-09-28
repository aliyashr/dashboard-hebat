import React from 'react';
import { CalendarRange, Save } from 'lucide-react';
import { FormField } from '../../../../components/ui/FormField';
import { EmptyState, ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { formatIndoDate, formatRupiah } from '../../../../lib/format';
import type { ProgramStage } from '../../../../types/api';
import { DirektoratField } from './DirektoratField';
import type { ProgramFormState } from './programForm';

const inputClass =
  'w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500';

const EditStageProgressRow: React.FC<{
  stage: ProgramStage;
  saving: boolean;
  disabled: boolean;
  onUpdate: (stage: ProgramStage, actualEnd: string | null) => void;
}> = ({ stage, saving, disabled, onUpdate }) => {
  const [actualEnd, setActualEnd] = React.useState(stage.actual_end?.slice(0, 10) ?? '');
  const savedActualEnd = stage.actual_end?.slice(0, 10) ?? '';

  React.useEffect(() => setActualEnd(savedActualEnd), [savedActualEnd]);
  const statusLabel = stage.actual_end
    ? 'Selesai'
    : stage.is_current || stage.actual_start
      ? 'Sedang berjalan'
      : 'Belum mulai';
  const statusClass = stage.actual_end
    ? 'bg-emerald-100 text-emerald-800'
    : stage.is_current
      ? 'bg-blue-100 text-blue-800'
      : 'bg-slate-100 text-slate-600';

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-xs font-bold text-slate-800">Tahap {stage.stage_no}: {stage.stage_name}</p>
          {stage.is_custom && <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-semibold text-violet-700">Kustom</span>}
          <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${statusClass}`}>{statusLabel}</span>
        </div>
        <p className="mt-0.5 text-[10px] text-slate-500">Target: {formatIndoDate(stage.planned_end)}</p>
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:shrink-0">
        <span className="text-[10px] font-semibold text-slate-500">Realisasi</span>
        <input
          type="date"
          aria-label={`Realisasi tahap ${stage.stage_name}`}
          value={actualEnd}
          disabled={disabled}
          onChange={(event) => setActualEnd(event.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:w-40"
        />
        <button
          type="button"
          disabled={disabled || actualEnd === savedActualEnd}
          onClick={() => onUpdate(stage, actualEnd || null)}
          aria-label={`Simpan realisasi tahap ${stage.stage_name}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </div>
  );
};

export const EditProgramForm: React.FC<{
  form: ProgramFormState;
  onFieldChange: <K extends keyof ProgramFormState>(key: K, value: ProgramFormState[K]) => void;
  direktoratOptions: string[];
  stages: ProgramStage[];
  stagesLoading: boolean;
  stagesError: unknown;
  onRetryStages: () => void;
  savingStageId: string | null;
  savingStage: boolean;
  onUpdateStageProgress: (stage: ProgramStage, actualEnd: string | null) => void;
  totalDanaProposal: number;
  error: string | null;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}> = ({
  form,
  onFieldChange: set,
  direktoratOptions,
  stages,
  stagesLoading,
  stagesError,
  onRetryStages,
  savingStageId,
  savingStage,
  onUpdateStageProgress,
  totalDanaProposal,
  error,
  saving,
  onSubmit,
  onCancel,
}) => {
  const paguHint =
    form.pagu.trim() !== '' && Number.isFinite(Number(form.pagu))
      ? `= ${formatRupiah(Number(form.pagu))}`
      : `Tanpa pagu, anggaran = total dana proposal (${formatRupiah(totalDanaProposal)}).`;

  return (
    <form onSubmit={onSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
      <FormField label="Nama Program" htmlFor="ep-name" required>
        <input id="ep-name" className={inputClass} value={form.name} maxLength={255} onChange={(e) => set('name', e.target.value)} />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DirektoratField
          value={form.direktorat}
          options={direktoratOptions}
          inputClass={inputClass}
          onChange={(v) => set('direktorat', v)}
        />
        <FormField label="Sumber Pendanaan" htmlFor="ep-dana">
          <select
            id="ep-dana"
            className={inputClass}
            value={form.sumberDana}
            onChange={(e) => set('sumberDana', e.target.value as ProgramFormState['sumberDana'])}
          >
            <option value="DAPT">DAPT (Dana Abadi Perguruan Tinggi)</option>
            <option value="DAPL">DAPL (Dana Abadi Penelitian)</option>
          </select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <FormField label="Tahun Anggaran" htmlFor="ep-tahun">
          <input
            id="ep-tahun"
            type="number"
            min={2000}
            max={2100}
            className={inputClass}
            value={form.tahunAnggaran}
            onChange={(e) => set('tahunAnggaran', e.target.value)}
          />
        </FormField>
        <FormField label="Pagu Anggaran Program (Rp)" htmlFor="ep-pagu" className="sm:col-span-2">
          <input
            id="ep-pagu"
            type="number"
            min={0}
            step={1}
            className={inputClass}
            value={form.pagu}
            placeholder="Kosongkan = pakai total dana proposal"
            onChange={(e) => set('pagu', e.target.value)}
          />
          <p className="text-[11px] text-slate-500">{paguHint}</p>
        </FormField>
      </div>

      <FormField label="Deskripsi & Ruang Lingkup" htmlFor="ep-desk">
        <textarea id="ep-desk" rows={4} className={inputClass} value={form.deskripsi} onChange={(e) => set('deskripsi', e.target.value)} />
      </FormField>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex items-start gap-2 border-b border-slate-200 pb-3">
          <CalendarRange className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Update Progres Setiap Tahapan</h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Catat tanggal realisasi penyelesaian. Target tahap hanya ditampilkan sebagai referensi.
            </p>
          </div>
        </div>

        {stagesLoading && <LoadingState label="Memuat tahapan program..." />}
        {!!stagesError && <ErrorState error={stagesError} onRetry={onRetryStages} />}
        {!stagesLoading && !stagesError && stages.length === 0 && <EmptyState label="Belum ada tahapan." />}

        {!stagesLoading && !stagesError && stages.length > 0 && (
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {stages.map((stage) => (
              <EditStageProgressRow
                key={stage.schedule_id}
                stage={stage}
                saving={savingStage && savingStageId === stage.schedule_id}
                disabled={savingStage || saving}
                onUpdate={onUpdateStageProgress}
              />
            ))}
          </div>
        )}
      </section>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
          {error}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-600/20 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </div>
    </form>
  );
};
