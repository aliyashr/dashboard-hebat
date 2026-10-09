import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useStageMasters } from '../../../../hooks/queries';
import { useDirektoratOptions } from '../../../../hooks/useDirektoratOptions';
import { useInvalidateDashboard } from '../../../../hooks/useInvalidateDashboard';
import { getErrorMessage } from '../../../../lib/api';
import { useAuth } from '../../../../context/AuthContext';
import { createProgram } from '../../../../services/admin';
import { CustomStageModal, type CustomStageDraft, type Notify } from '../../shared';
import { ProgramMasterDataSection } from './ProgramMasterDataSection';
import { defaultStages, emptyProgram, sortStages, toCreatePayload, validateDraft, type FormStage } from './programDraft';
import { StageTimelineSection } from './StageTimelineSection';

/** Tab 1: formulir pendaftaran program baru beserta timeline tahapannya. */
export const CreateProgramTab: React.FC<{ notify: Notify }> = ({ notify }) => {
  const currentYear = new Date().getFullYear();
  const { user } = useAuth();
  const operatorDirektorat = user?.role === 'OPERATOR' ? user.operatorDirektorat : null;
  const invalidate = useInvalidateDashboard();
  const allDirektoratOptions = useDirektoratOptions();
  const direktoratOptions = operatorDirektorat ? [operatorDirektorat] : allDirektoratOptions;

  const [program, setProgram] = useState(() => ({
    ...emptyProgram(currentYear),
    ...(operatorDirektorat ? { direktorat: operatorDirektorat } : {}),
  }));
  const [stages, setStages] = useState<FormStage[]>([]);
  const [customModal, setCustomModal] = useState<CustomStageDraft | null>(null);
  const mastersQuery = useStageMasters(program.sumber_dana === 'APBN' ? 'PROGRAM_APBN' : 'PROGRAM');
  const masters = mastersQuery.data ?? [];

  useEffect(() => {
    if (masters.length && stages.length === 0) setStages(defaultStages(masters, program.tahun_pelaksanaan));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [masters]);

  const resetAll = () => {
    setProgram({
      ...emptyProgram(currentYear),
      ...(operatorDirektorat ? { direktorat: operatorDirektorat } : {}),
    });
    setStages(program.sumber_dana === 'APBN' ? [] : defaultStages(masters, currentYear));
  };

  const mutation = useMutation({
    mutationFn: createProgram,
    onSuccess: async (created) => {
      await invalidate();
      notify('success', `Program "${created.name}" berhasil dibuat dengan ${stages.length} tahapan.`);
      resetAll();
    },
    onError: (err) => notify('error', getErrorMessage(err)),
  });

  const handleYearChange = (year: number) => {
    setProgram((prev) => ({ ...prev, tahun_pelaksanaan: year }));
    if (year >= 2000 && year <= 2100) {
      setStages((prev) => prev.map((s) => ({ ...s, targetDate: s.targetDate.replace(/^\d{4}/, String(year)) })));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const error = validateDraft(program, stages);
    if (error) return notify('error', error);
    mutation.mutate(toCreatePayload(program, stages));
  };

  const addCustomStage = (draft: CustomStageDraft) => {
    const name = draft.name.trim();
    if (!name) return notify('error', 'Nama tahapan kustom wajib diisi.');
    const stage: FormStage = {
      key: `c-${Date.now()}`,
      stageOrder: draft.insertAfterOrder,
      name,
      category: draft.category,
      targetDate: draft.targetDate,
      isCustom: true,
    };
    setStages((prev) => sortStages([...prev, stage]));
    setCustomModal(null);
    notify('success', `Tahapan kustom "${name}" ditambahkan ke formulir.`);
  };

  if (mastersQuery.isLoading) return <LoadingState label="Memuat master tahapan..." />;
  if (mastersQuery.isError) return <ErrorState error={mastersQuery.error} onRetry={() => mastersQuery.refetch()} />;

  return (
    <div className="w-full max-w-none space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      {/* Blue Gradient Hero Header */}
      <div className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-r from-[#17389a] via-[#1d48be] to-[#2557ce] p-6 text-white shadow-md sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-white/5 blur-xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-10 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full border border-white/10 bg-white/5"
        />

        <div className="relative">
          <h3 className="text-lg font-extrabold text-white sm:text-xl tracking-tight">
            Formulir Pendaftaran Program Strategis Baru
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-white/80">
            Masukkan data induk program serta tetapkan tanggal target untuk tahapan standar dan tahapan kustom.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* 1. Data Induk Program */}
        <ProgramMasterDataSection
          value={program}
          onChange={(patch) => {
            setProgram((prev) => ({ ...prev, ...patch }));
            if (patch.sumber_dana && (patch.sumber_dana === 'APBN') !== (program.sumber_dana === 'APBN')) {
              setStages([]);
            }
          }}
          onYearChange={handleYearChange}
          direktoratOptions={direktoratOptions}
          operatorDirektorat={operatorDirektorat}
        />

        {/* 2. Penetapan Timeline Rancangan */}
        <StageTimelineSection
          stages={stages}
          onAddCustom={() =>
            setCustomModal({
              name: '',
              category: 'Penyiapan Dokumen',
              targetDate: `${program.tahun_pelaksanaan}-06-01`,
              insertAfterOrder: masters[masters.length - 1]?.order ?? 1,
            })
          }
          onResetDefault={() => setStages(defaultStages(masters, program.tahun_pelaksanaan))}
          onDateChange={(key, date) => setStages((prev) => prev.map((s) => (s.key === key ? { ...s, targetDate: date } : s)))}
          onRemove={(key) => setStages((prev) => prev.filter((s) => s.key !== key))}
        />

        {/* Footer: Required note + Action buttons */}
        <div className="flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-400">
            <span className="font-bold text-red-500">*</span> Wajib diisi
          </p>

          <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
            <button
              type="button"
              onClick={resetAll}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50 cursor-pointer"
            >
              Reset Form
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              {mutation.isPending ? 'Menyimpan...' : `Simpan & Daftarkan Program (${stages.length} Tahapan)`}
            </button>
          </div>
        </div>
      </form>

      {customModal && (
        <CustomStageModal
          initial={customModal}
          afterOptions={masters.map((m) => ({ order: m.order, label: `Tahap ${m.order}: ${m.name}` }))}
          onClose={() => setCustomModal(null)}
          onSubmit={addCustomStage}
        />
      )}
    </div>
  );
};
