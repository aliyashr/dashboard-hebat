import React from 'react';
import { CalendarRange, Upload } from 'lucide-react';

import { Button } from '../../../../components/ui/Button';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../../../components/ui/QueryState';

import {
  formatIndoDate,
  formatRupiah,
} from '../../../../lib/format';

import type { ProgramStage } from '../../../../types/api';
import type { OperatorDirektorat } from '../../../../types/auth';
import type { ProgramFormState } from './programForm';
import { FIELD_INPUT as inputClass, Field } from '../../shared/formFields';

type StageActualEndChange = {
  scheduleId: string;
  actualEnd: string | null;
};

type StageDocumentChange = {
  scheduleId: string;
  file: File;
};

const EditStageProgressRow: React.FC<{
  stage: ProgramStage;
  actualEnd: string;
  selectedFile: File | null;
  saving: boolean;
  onChange: (value: string) => void;
  onSelectFile: (file: File) => void;
}> = ({ stage, actualEnd, selectedFile, saving, onChange, onSelectFile }) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const statusLabel = actualEnd
    ? 'Selesai'
    : stage.is_current || stage.actual_start
      ? 'Sedang berjalan'
      : 'Belum mulai';

  const statusClass = actualEnd
    ? 'bg-[#0b2447]/10 text-[#0b2447]'
    : stage.is_current
      ? 'bg-blue-50 text-blue-700'
      : 'bg-slate-100 text-slate-600';

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="break-words text-sm font-medium text-slate-800">
            {stage.stage_no}. {stage.stage_name}
          </p>
          {stage.is_custom && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Kustom</span>
          )}
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass}`}>{statusLabel}</span>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">Target: {formatIndoDate(stage.planned_end)}</p>
        {selectedFile && (
          <p className="mt-1 truncate text-xs font-medium text-blue-700">Dokumen dipilih: {selectedFile.name}</p>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-xs font-medium text-slate-500">
          Realisasi
          <input
            type="date"
            aria-label={`Realisasi tahap ${stage.stage_name}`}
            value={actualEnd}
            disabled={saving}
            onChange={(event) => onChange(event.target.value)}
            className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:w-40"
          />
        </label>

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onSelectFile(file);
            event.target.value = '';
          }}
        />

        <button
          type="button"
          disabled={saving}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-blue-100 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          {selectedFile ? 'Ganti dokumen' : 'Upload dokumen'}
        </button>
      </div>
    </div>
  );
};

/**
 * Isi form edit detail program: bagian isian bergulir dan tombol Batal/Simpan menempel di bawah,
 * sama dengan form "Tambah tugas".
 */
export const EditProgramForm: React.FC<{
  form: ProgramFormState;
  onFieldChange: <K extends keyof ProgramFormState>(key: K, value: ProgramFormState[K]) => void;
  direktoratOptions: string[];
  operatorDirektorat?: OperatorDirektorat | null;
  canUpdateStages: boolean;
  stages: ProgramStage[];
  stagesLoading: boolean;
  stagesError: unknown;
  onRetryStages: () => void;
  totalDanaProposal: number;
  error: string | null;
  saving: boolean;
  onSubmit: (e: React.FormEvent, stageChanges: StageActualEndChange[], stageDocuments: StageDocumentChange[]) => void;
  onCancel: () => void;
}> = ({
  form,
  onFieldChange: set,
  direktoratOptions,
  operatorDirektorat,
  canUpdateStages,
  stages,
  stagesLoading,
  stagesError,
  onRetryStages,
  totalDanaProposal,
  error,
  saving,
  onSubmit,
  onCancel,
}) => {
  const [stageActualEnds, setStageActualEnds] = React.useState<Record<string, string>>({});
  const [stageDocuments, setStageDocuments] = React.useState<Record<string, File>>({});

  const paguHint =
    form.pagu.trim() !== '' && Number.isFinite(Number(form.pagu))
      ? `= ${formatRupiah(Number(form.pagu))}`
      : `Tanpa pagu, anggaran = total dana proposal (${formatRupiah(totalDanaProposal)}).`;

  const handleFormSubmit = (e: React.FormEvent) => {
    const stageChanges = stages
      .map((stage) => {
        const original = stage.actual_end?.slice(0, 10) ?? '';
        const current = stageActualEnds[stage.schedule_id] ?? original;
        return { scheduleId: stage.schedule_id, actualEnd: current || null, original };
      })
      .filter((stage) => stage.actualEnd !== (stage.original || null))
      .map(({ scheduleId, actualEnd }) => ({ scheduleId, actualEnd }));

    const stageDocumentChanges: StageDocumentChange[] = Object.entries(stageDocuments).map(
      ([scheduleId, file]) => ({ scheduleId, file }),
    );

    onSubmit(e, stageChanges, stageDocumentChanges);
  };

  return (
    <form onSubmit={handleFormSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <Field label="Nama program" htmlFor="ep-name" required>
          <input
            id="ep-name"
            className={inputClass}
            value={form.name}
            maxLength={255}
            onChange={(e) => set('name', e.target.value)}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Direktorat" htmlFor="ep-dir" required>
            <select
              id="ep-dir"
              className={inputClass}
              value={form.direktorat}
              disabled={Boolean(operatorDirektorat)}
              onChange={(e) => set('direktorat', e.target.value)}
            >
              {direktoratOptions.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>

          <Field
            label="Sumber pendanaan"
            htmlFor="ep-dana"
            hint="Menentukan template tahapan; tidak dapat diubah setelah program dibuat."
          >
            <select id="ep-dana" className={inputClass} value={form.sumberDana} disabled>
              <option value="DAPT">DAPT (Dana Abadi Perguruan Tinggi)</option>
              <option value="DAPL">DAPL (Dana Abadi Penelitian)</option>
              <option value="APBN">APBN (Anggaran Pendapatan dan Belanja Negara)</option>
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Tahun anggaran" htmlFor="ep-tahun">
            <input
              id="ep-tahun"
              type="number"
              min={2000}
              max={2100}
              className={inputClass}
              value={form.tahunAnggaran}
              onChange={(e) => set('tahunAnggaran', e.target.value)}
            />
          </Field>

          <Field label="Pagu anggaran program (Rp)" htmlFor="ep-pagu" className="sm:col-span-2" hint={paguHint}>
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
          </Field>
        </div>

        <Field label="Deskripsi & ruang lingkup (opsional)" htmlFor="ep-desk">
          <textarea
            id="ep-desk"
            rows={4}
            className={`${inputClass} resize-y`}
            value={form.deskripsi}
            onChange={(e) => set('deskripsi', e.target.value)}
          />
        </Field>

        {canUpdateStages && (
          <section className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-start gap-2">
              <CalendarRange className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-800">Update Progres Setiap Tahapan</h3>
                <p className="mt-0.5 text-xs text-slate-500">Catat tanggal realisasi penyelesaian. Target tahap hanya sebagai referensi.</p>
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
                    actualEnd={stageActualEnds[stage.schedule_id] ?? stage.actual_end?.slice(0, 10) ?? ''}
                    selectedFile={stageDocuments[stage.schedule_id] ?? null}
                    saving={saving}
                    onChange={(value) => setStageActualEnds((current) => ({ ...current, [stage.schedule_id]: value }))}
                    onSelectFile={(file) => setStageDocuments((current) => ({ ...current, [stage.schedule_id]: file }))}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Batal</Button>
        <Button type="submit" isLoading={saving}>Simpan</Button>
      </div>
    </form>
  );
};
