import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation } from '@tanstack/react-query';
import { X } from 'lucide-react';

import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useProgramDetail, useProgramStages } from '../../../../hooks/queries';
import { useManageableDirektorats } from '../../shared/useManageableDirektorats';
import { useAccess } from '../../../../hooks/useAccess';
import { useInvalidateDashboard } from '../../../../hooks/useInvalidateDashboard';
import { getErrorMessage } from '../../../../lib/api';

import {
  updateProgram,
  updateProgramSchedule,
  uploadStageDocument,
  type UpdateProgramInput,
} from '../../../../services/admin';

import { EditProgramForm } from './EditProgramForm';
import type { OperatorDirektorat } from '../../../../types/auth';
import {
  buildChanges,
  formFromDetail,
  validateForm,
  type ProgramFormState,
} from './programForm';

type StageActualEndChange = {
  scheduleId: string;
  actualEnd: string | null;
};

type StageDocumentChange = {
  scheduleId: string;
  file: File;
};

type SavePayload = {
  changes: UpdateProgramInput;
  stageChanges: StageActualEndChange[];
  stageDocuments: StageDocumentChange[];
};

/**
 * Modal edit detail program dan progres realisasi setiap tahap.
 */
export const EditProgramModal: React.FC<{
  programId: string;
  operatorDirektorat?: OperatorDirektorat | null;
  onClose: () => void;
  onSaved?: (message: string) => void;
  onError?: (message: string) => void;
}> = ({ programId, operatorDirektorat, onClose, onSaved, onError }) => {
  const detailQuery = useProgramDetail(programId);
  const stagesQuery = useProgramStages(programId);

  const detail = detailQuery.data;
  const { can } = useAccess();
  const canUpdateStages = !!detail && can('stage_update', detail.direktorat);
  const invalidate = useInvalidateDashboard();
  // Pilihan & penguncian direktorat dari cakupan PROGRAM_MANAGE (prop operatorDirektorat tetap dihormati).
  const manageable = useManageableDirektorats(detail?.direktorat);
  const lockedDirektorat = operatorDirektorat ?? manageable.locked;
  const direktoratOptions = lockedDirektorat ? [lockedDirektorat] : manageable.options;

  const [form, setForm] = useState<ProgramFormState | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Isi form sekali saat data program selesai dimuat
  useEffect(() => {
    if (detail && !form) {
      setForm(formFromDetail(detail));
    }
  }, [detail, form]);

  // Tutup dengan tombol Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const saveMutation = useMutation({
    mutationFn: async ({
      changes,
      stageChanges,
      stageDocuments,
    }: SavePayload) => {
      // 1. Simpan detail program kalau ada perubahan
      if (Object.keys(changes).length > 0) {
        await updateProgram(programId, changes);
      }

      // 2. Simpan semua realisasi tahap yang berubah
      await Promise.all(
        stageChanges.map(({ scheduleId, actualEnd }) =>
          updateProgramSchedule(programId, scheduleId, {
            actualEnd,
          }),
        ),
      );

      // 3. Upload semua dokumen yang dipilih
      await Promise.all(
        stageDocuments.map(({ scheduleId, file }) =>
          uploadStageDocument(programId, scheduleId, file),
        ),
      );
    },

    onSuccess: async (_data, { changes, stageChanges, stageDocuments }) => {
      await invalidate();

      if (Object.keys(changes).length > 0) {
        onSaved?.(
          `Detail program "${changes.name ?? detail?.nama_program}" berhasil diperbarui.`,
        );
      } else if (stageChanges.length > 0 && stageDocuments.length > 0) {
        onSaved?.('Realisasi tahapan dan dokumen berhasil diperbarui.');
      } else if (stageChanges.length > 0) {
        onSaved?.('Realisasi tahapan berhasil diperbarui.');
      } else if (stageDocuments.length > 0) {
        onSaved?.('Dokumen berhasil diunggah.');
      }

      onClose();
    },

    onError: (err) => {
      const msg = getErrorMessage(err);
      setError(msg);
      onError?.(msg);
    },
  });

  const handleSubmit = (
    e: React.FormEvent,
    stageChanges: StageActualEndChange[],
    stageDocuments: StageDocumentChange[],
  ) => {
    e.preventDefault();

    if (!form || !detail) return;

    setError(null);

    const invalid = validateForm(form);

    if (invalid) {
      setError(invalid);
      return;
    }

    const changes = buildChanges(form, detail);

    if (
      Object.keys(changes).length === 0 &&
      stageChanges.length === 0 &&
      stageDocuments.length === 0
    ) {
      setError('Belum ada perubahan untuk disimpan.');
      return;
    }

    saveMutation.mutate({
      changes,
      stageChanges,
      stageDocuments,
    });
  };

  const setField = <K extends keyof ProgramFormState>(
    key: K,
    value: ProgramFormState[K],
  ) => {
    setError(null);

    setForm((current) =>
      current ? { ...current, [key]: value } : current,
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-sm sm:p-6"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saveMutation.isPending) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-program-title"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Kepala sama dengan form "Tambah tugas": judul + keterangan kecil + tombol tutup. */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id="edit-program-title" className="text-lg font-bold text-slate-900">
              Edit Detail Program
            </h2>
            <p className="mt-1 truncate text-xs text-slate-500">
              {detail?.nama_program ?? 'Ubah informasi program dan catat realisasi tahapan.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saveMutation.isPending}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {detailQuery.isLoading && (
          <div className="px-5 py-4"><LoadingState label="Memuat detail program..." /></div>
        )}

        {detailQuery.isError && (
          <div className="px-5 py-4">
            <ErrorState error={detailQuery.error} onRetry={() => detailQuery.refetch()} />
          </div>
        )}

        {form && detail && (
          <EditProgramForm
            form={form}
            onFieldChange={setField}
            direktoratOptions={direktoratOptions}
            operatorDirektorat={lockedDirektorat}
            canUpdateStages={canUpdateStages}
            stages={stagesQuery.data ?? []}
            stagesLoading={stagesQuery.isLoading}
            stagesError={stagesQuery.error}
            onRetryStages={() => stagesQuery.refetch()}
            totalDanaProposal={detail.total_dana_proposal}
            error={error}
            saving={saveMutation.isPending}
            onSubmit={handleSubmit}
            onCancel={onClose}
          />
        )}
      </section>
    </div>,
    document.body,
  );
};
