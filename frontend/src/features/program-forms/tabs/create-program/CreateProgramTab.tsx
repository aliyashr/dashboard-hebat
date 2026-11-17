import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useStageMasters } from '../../../../hooks/queries';
import { useInvalidateDashboard } from '../../../../hooks/useInvalidateDashboard';
import { getErrorMessage } from '../../../../lib/api';
import { createProgram } from '../../../../services/admin';
import { CustomStageModal, type CustomStageDraft, type Notify } from '../../shared';
import { useManageableDirektorats } from '../../shared/useManageableDirektorats';
import { ProgramMasterDataSection } from './ProgramMasterDataSection';
import { defaultStages, emptyProgram, sortStages, toCreatePayload, validateDraft, type FormStage } from './programDraft';
import { StageTimelineSection } from './StageTimelineSection';

/** Tab 1: formulir pendaftaran program baru beserta timeline tahapannya. */
export const CreateProgramTab: React.FC<{
  notify: Notify;
  /** 'dialog' = tanpa kerangka panel & judul (dipakai ProgramCreateDialog). */
  variant?: 'panel' | 'dialog';
  /** Dipanggil setelah program berhasil dibuat (mis. menutup dialog). */
  onCreated?: () => void;
  onCancel?: () => void;
}> = ({ notify, variant = 'panel', onCreated, onCancel }) => {
  const currentYear = new Date().getFullYear();
  // Direktorat dikunci bila cakupan PROGRAM_MANAGE hanya satu direktorat (dulu: akun OPERATOR).
  const { options: direktoratOptions, locked: operatorDirektorat } = useManageableDirektorats();
  const invalidate = useInvalidateDashboard();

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
      onCreated?.();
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
    <div className={variant === 'dialog' ? 'w-full' : 'w-full max-w-none space-y-4 panel p-5 sm:p-7'}>
      {variant === 'panel' && (
        <div className="mb-6">
          <h3 className="text-2xl font-semibold tracking-tight text-[#0b2447]">Buat program baru</h3>
          <p className="mt-1 text-[15px] text-slate-500">Isi data program, lalu periksa jadwal tahapannya.</p>
        </div>
      )}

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
        <div className={`flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center ${variant === 'dialog' ? 'sticky bottom-0 -mx-6 -mb-6 bg-white/95 px-6 pb-6 backdrop-blur sm:-mx-8 sm:px-8' : ''}`}>
          <p className="text-sm text-slate-500">
            <span className="font-semibold text-red-500">*</span> Wajib diisi
          </p>

          <div className="flex w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
            <button
              type="button"
              onClick={onCancel ?? resetAll}
              className="cursor-pointer rounded-full bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
            >
              {onCancel ? 'Batal' : 'Reset form'}
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0b2447] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              <Check className="h-4 w-4 stroke-[2.5]" />
              {mutation.isPending ? 'Menyimpan...' : `Simpan program (${stages.length} tahap)`}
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
