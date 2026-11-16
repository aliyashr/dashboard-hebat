import React from 'react';
import { CalendarRange, Save, Upload } from 'lucide-react';

import { FormField } from '../../../../components/ui/FormField';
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
import { DirektoratField } from './DirektoratField';
import type { ProgramFormState } from './programForm';

const inputClass =
  'w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500';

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
}> = ({
  stage,
  actualEnd,
  selectedFile,
  saving,
  onChange,
  onSelectFile,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const statusLabel = actualEnd
    ? 'Selesai'
    : stage.is_current || stage.actual_start
      ? 'Sedang berjalan'
      : 'Belum mulai';

  const statusClass = actualEnd
    ? 'bg-emerald-100 text-emerald-800'
    : stage.is_current
      ? 'bg-blue-100 text-blue-800'
      : 'bg-slate-100 text-slate-600';

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="truncate text-xs font-bold text-slate-800">
            Tahap {stage.stage_no}: {stage.stage_name}
          </p>

          {stage.is_custom && (
            <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-semibold text-violet-700">
              Kustom
            </span>
          )}

          <span
            className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${statusClass}`}
          >
            {statusLabel}
          </span>
        </div>

        <p className="mt-0.5 text-[10px] text-slate-500">
          Target: {formatIndoDate(stage.planned_end)}
        </p>

        {selectedFile && (
          <p className="mt-1 truncate text-[10px] font-semibold text-blue-600">
            Dokumen dipilih: {selectedFile.name}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold text-slate-500">
            Realisasi
          </span>

          <input
            type="date"
            aria-label={`Realisasi tahap ${stage.stage_name}`}
            value={actualEnd}
            disabled={saving}
            onChange={(event) => onChange(event.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:w-40"
          />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];

            if (file) {
              onSelectFile(file);
            }

            event.target.value = '';
          }}
        />

        <button
          type="button"
          disabled={saving}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />

          {selectedFile
            ? 'Ganti Dokumen'
            : 'Upload Dokumen'}
        </button>
      </div>
    </div>
  );
};

export const EditProgramForm: React.FC<{
  form: ProgramFormState;

  onFieldChange: <K extends keyof ProgramFormState>(
    key: K,
    value: ProgramFormState[K],
  ) => void;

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

  onSubmit: (
    e: React.FormEvent,
    stageChanges: StageActualEndChange[],
    stageDocuments: StageDocumentChange[],
  ) => void;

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
  const [stageActualEnds, setStageActualEnds] =
    React.useState<Record<string, string>>({});

  const [stageDocuments, setStageDocuments] =
    React.useState<Record<string, File>>({});

  const paguHint =
    form.pagu.trim() !== '' &&
    Number.isFinite(Number(form.pagu))
      ? `= ${formatRupiah(Number(form.pagu))}`
      : `Tanpa pagu, anggaran = total dana proposal (${formatRupiah(
          totalDanaProposal,
        )}).`;

  const handleStageActualEndChange = (
    scheduleId: string,
    value: string,
  ) => {
    setStageActualEnds((current) => ({
      ...current,
      [scheduleId]: value,
    }));
  };

  const handleStageDocumentSelect = (
    scheduleId: string,
    file: File,
  ) => {
    setStageDocuments((current) => ({
      ...current,
      [scheduleId]: file,
    }));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    const stageChanges = stages
      .map((stage) => {
        const original =
          stage.actual_end?.slice(0, 10) ?? '';

        const current =
          stageActualEnds[stage.schedule_id] ?? original;

        return {
          scheduleId: stage.schedule_id,
          actualEnd: current || null,
          original,
        };
      })
      .filter(
        (stage) => stage.actualEnd !== stage.original,
      )
      .map(({ scheduleId, actualEnd }) => ({
        scheduleId,
        actualEnd,
      }));

    const stageDocumentChanges: StageDocumentChange[] =
      Object.entries(stageDocuments).map(
        ([scheduleId, file]) => ({
          scheduleId,
          file,
        }),
      );

    onSubmit(
      e,
      stageChanges,
      stageDocumentChanges,
    );
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="flex-1 space-y-4 overflow-y-auto p-5"
    >
      <FormField
        label="Nama Program"
        htmlFor="ep-name"
        required
      >
        <input
          id="ep-name"
          className={inputClass}
          value={form.name}
          maxLength={255}
          onChange={(e) =>
            set('name', e.target.value)
          }
        />
      </FormField>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <DirektoratField
          value={form.direktorat}
          options={direktoratOptions}
          disabled={Boolean(operatorDirektorat)}
          inputClass={inputClass}
          onChange={(v) =>
            set('direktorat', v)
          }
        />

        <FormField
          label="Sumber Pendanaan"
          htmlFor="ep-dana"
        >
          <select
            id="ep-dana"
            className={inputClass}
            value={form.sumberDana}
            disabled
          >
            <option value="DAPT">
              DAPT (Dana Abadi Perguruan Tinggi)
            </option>

            <option value="DAPL">
              DAPL (Dana Abadi Penelitian)
            </option>

            <option value="APBN">
              APBN (Anggaran Pendapatan dan Belanja Negara)
            </option>
          </select>
          <span className="text-[11px] text-slate-500">
            Sumber dana menentukan template tahapan dan tidak dapat diubah setelah program dibuat.
          </span>
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField
          label="Tahun Anggaran"
          htmlFor="ep-tahun"
        >
          <input
            id="ep-tahun"
            type="number"
            min={2000}
            max={2100}
            className={inputClass}
            value={form.tahunAnggaran}
            onChange={(e) =>
              set('tahunAnggaran', e.target.value)
            }
          />
        </FormField>

        <FormField
          label="Pagu Anggaran Program (Rp)"
          htmlFor="ep-pagu"
          className="sm:col-span-2"
        >
          <input
            id="ep-pagu"
            type="number"
            min={0}
            step={1}
            className={inputClass}
            value={form.pagu}
            placeholder="Kosongkan = pakai total dana proposal"
            onChange={(e) =>
              set('pagu', e.target.value)
            }
          />

          <p className="text-[11px] text-slate-500">
            {paguHint}
          </p>
        </FormField>
      </div>

      <FormField
        label="Deskripsi & Ruang Lingkup"
        htmlFor="ep-desk"
      >
        <textarea
          id="ep-desk"
          rows={4}
          className={inputClass}
          value={form.deskripsi}
          onChange={(e) =>
            set('deskripsi', e.target.value)
          }
        />
      </FormField>

      {canUpdateStages && <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex items-start gap-2 border-b border-slate-200 pb-3">
          <CalendarRange className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />

          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Update Progres Setiap Tahapan
            </h3>

            <p className="mt-0.5 text-[11px] text-slate-500">
              Catat tanggal realisasi penyelesaian. Target tahap hanya ditampilkan sebagai referensi.
            </p>
          </div>
        </div>

        {stagesLoading && (
          <LoadingState label="Memuat tahapan program..." />
        )}

        {!!stagesError && (
          <ErrorState
            error={stagesError}
            onRetry={onRetryStages}
          />
        )}

        {!stagesLoading &&
          !stagesError &&
          stages.length === 0 && (
            <EmptyState label="Belum ada tahapan." />
          )}

        {!stagesLoading &&
          !stagesError &&
          stages.length > 0 && (
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {stages.map((stage) => {
                const actualEnd =
                  stageActualEnds[stage.schedule_id] ??
                  stage.actual_end?.slice(0, 10) ??
                  '';

                const selectedFile =
                  stageDocuments[stage.schedule_id] ??
                  null;

                return (
                  <EditStageProgressRow
                    key={stage.schedule_id}
                    stage={stage}
                    actualEnd={actualEnd}
                    selectedFile={selectedFile}
                    saving={saving}
                    onChange={(value) =>
                      handleStageActualEndChange(
                        stage.schedule_id,
                        value,
                      )
                    }
                    onSelectFile={(file) =>
                      handleStageDocumentSelect(
                        stage.schedule_id,
                        file,
                      )
                    }
                  />
                );
              })}
            </div>
          )}
      </section>}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"
        >
          {error}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          Batal
        </button>

        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />

          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </div>
    </form>
  );
};
