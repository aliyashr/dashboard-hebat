import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '../../../../components/ui/Button';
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

  if (mastersQuery.isLoading) return <div className="px-5 py-4"><LoadingState label="Memuat master tahapan..." /></div>;
  if (mastersQuery.isError) return <div className="px-5 py-4"><ErrorState error={mastersQuery.error} onRetry={() => mastersQuery.refetch()} /></div>;

  // Dialog: isi bergulir + tombol menempel di bawah (sama dengan form Tambah tugas). Panel: kartu dengan kepala sendiri.
  return (
    <div className={variant === 'dialog' ? 'flex min-h-0 flex-1 flex-col' : 'w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm'}>
      {variant === 'panel' && (
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-lg font-bold text-slate-900">Buat program baru</h3>
          <p className="mt-1 text-xs text-slate-500">Isi data program, lalu periksa jadwal tahapannya.</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className={`space-y-4 px-5 py-4 ${variant === 'dialog' ? 'min-h-0 flex-1 overflow-y-auto' : ''}`}>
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

        </div>

        {/* Kaki form sama dengan form Tambah tugas: latar abu muda, Batal + Simpan. */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3">
          <p className="text-xs text-slate-500"><span className="text-rose-500">*</span> Wajib diisi</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onCancel ?? resetAll} disabled={mutation.isPending}>
              {onCancel ? 'Batal' : 'Reset form'}
            </Button>
            <Button type="submit" isLoading={mutation.isPending}>
              Simpan ({stages.length} tahap)
            </Button>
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
