import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation } from '@tanstack/react-query';
import { Pencil, X } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useProgramDetail, useProgramStages } from '../../../../hooks/queries';
import { useDirektoratOptions } from '../../../../hooks/useDirektoratOptions';
import { useInvalidateDashboard } from '../../../../hooks/useInvalidateDashboard';
import { getErrorMessage } from '../../../../lib/api';
import { updateProgram, updateProgramSchedule, type UpdateProgramInput } from '../../../../services/admin';
import type { ProgramStage } from '../../../../types/api';
import { EditProgramForm } from './EditProgramForm';
import { buildChanges, formFromDetail, validateForm, type ProgramFormState } from './programForm';

/**
 * Modal edit detail program dan progres realisasi setiap tahap.
 */
export const EditProgramModal: React.FC<{
  programId: string;
  onClose: () => void;
  onSaved?: (message: string) => void;
  onError?: (message: string) => void;
}> = ({ programId, onClose, onSaved, onError }) => {
  const detailQuery = useProgramDetail(programId);
  const stagesQuery = useProgramStages(programId);
  const detail = detailQuery.data;
  const invalidate = useInvalidateDashboard();
  const direktoratOptions = useDirektoratOptions(detail?.direktorat);
  const [form, setForm] = useState<ProgramFormState | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Isi form sekali saat data program selesai dimuat
  useEffect(() => {
    if (detail && !form) setForm(formFromDetail(detail));
  }, [detail, form]);

  // Tutup dengan tombol Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const mutation = useMutation({
    mutationFn: (changes: UpdateProgramInput) => updateProgram(programId, changes),
    onSuccess: async (_d, changes) => {
      await invalidate();
      onSaved?.(`Detail program "${changes.name ?? detail?.nama_program}" berhasil diperbarui.`);
      onClose();
    },
    onError: (err) => {
      const msg = getErrorMessage(err);
      setError(msg);
      onError?.(msg);
    },
  });

  const progressMutation = useMutation({
    mutationFn: (vars: { stage: ProgramStage; actualEnd: string | null }) =>
      updateProgramSchedule(programId, vars.stage.schedule_id, { actualEnd: vars.actualEnd }),
    onSuccess: async (_data, { stage }) => {
      await invalidate();
      setError(null);
      onSaved?.(`Realisasi tahap "${stage.stage_name}" berhasil diperbarui.`);
    },
    onError: (err) => {
      const msg = getErrorMessage(err);
      setError(msg);
      onError?.(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || !detail) return;
    setError(null);
    const invalid = validateForm(form);
    if (invalid) return setError(invalid);
    const changes = buildChanges(form, detail);
    if (Object.keys(changes).length === 0) return setError('Belum ada perubahan untuk disimpan.');
    mutation.mutate(changes);
  };

  const setField = <K extends keyof ProgramFormState>(key: K, value: ProgramFormState[K]) => {
    setError(null);
    setForm((f) => (f ? { ...f, [key]: value } : f));
  };

  const updateStageProgress = (stage: ProgramStage, actualEnd: string | null) => {
    if (actualEnd === (stage.actual_end?.slice(0, 10) ?? null)) return;
    setError(null);
    progressMutation.mutate({ stage, actualEnd });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-program-title"
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <h2 id="edit-program-title" className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Pencil className="w-4 h-4 text-blue-600" />
            Edit Detail Program
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {detailQuery.isLoading && <LoadingState label="Memuat detail program..." />}
        {detailQuery.isError && <ErrorState error={detailQuery.error} onRetry={() => detailQuery.refetch()} />}

        {form && detail && (
          <EditProgramForm
            form={form}
            onFieldChange={setField}
            direktoratOptions={direktoratOptions}
            stages={stagesQuery.data ?? []}
            stagesLoading={stagesQuery.isLoading}
            stagesError={stagesQuery.error}
            onRetryStages={() => stagesQuery.refetch()}
            savingStageId={progressMutation.variables?.stage.schedule_id ?? null}
            savingStage={progressMutation.isPending}
            onUpdateStageProgress={updateStageProgress}
            totalDanaProposal={detail.total_dana_proposal}
            error={error}
            saving={mutation.isPending || progressMutation.isPending}
            onSubmit={handleSubmit}
            onCancel={onClose}
          />
        )}
      </div>
    </div>,
    document.body,
  );
};
