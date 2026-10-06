import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { PlusCircle, Save } from 'lucide-react';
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
    <div className="admin-program-form w-full max-w-none space-y-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <PlusCircle className="w-5 h-5 text-blue-600" />
          Formulir Pendaftaran Program Strategis Baru
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Masukkan data induk program serta tetapkan tanggal target untuk tahapan standar dan tahapan kustom.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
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

        <div className="flex flex-col items-stretch justify-end gap-3 border-t border-slate-100 pt-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={resetAll}
            className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200 cursor-pointer"
          >
            Reset Form
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {mutation.isPending ? 'Menyimpan...' : `Simpan & Daftarkan Program (${stages.length} Tahapan)`}
          </button>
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
