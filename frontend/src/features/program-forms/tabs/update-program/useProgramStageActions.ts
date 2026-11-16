import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useInvalidateDashboard } from '../../../../hooks/useInvalidateDashboard';
import { getErrorMessage } from '../../../../lib/api';
import { formatIndoDate } from '../../../../lib/format';
import {
  addCustomStage,
  deleteCustomStage,
  deleteStageDocument,
  updateProgramSchedule,
  uploadStageDocument,
} from '../../../../services/admin';
import type { ProgramStage } from '../../../../types/api';
import type { CustomStageDraft, Notify } from '../../shared';

const MAX_DOC_MB = 10;

type ScheduleBody = { plannedEnd?: string; actualStart?: string | null; actualEnd?: string | null; reason?: string };

/**
 * Semua aksi pada tahapan program (revisi target, realisasi, berkas, tahap kustom)
 * beserta notifikasinya. Komponen tampilan cukup memanggil fungsi-fungsi ini.
 */
export function useProgramStageActions(programId: string | undefined, notify: Notify, onCustomAdded: () => void) {
  const invalidate = useInvalidateDashboard();
  // Dinaikkan saat simpan gagal supaya input tanggal kembali ke nilai dari server
  const [resetToken, setResetToken] = useState(0);
  const onError = (err: unknown) => notify('error', getErrorMessage(err));
  const done = (message: string) => async () => {
    await invalidate();
    notify('success', message);
  };

  const schedule = useMutation({
    mutationFn: (vars: { stage: ProgramStage; body: ScheduleBody }) =>
      updateProgramSchedule(programId!, vars.stage.schedule_id, vars.body),
    onSuccess: async (_data, { stage, body }) => {
      await invalidate();
      if (body.plannedEnd) {
        notify('success', `Target "${stage.stage_name}" direvisi ke ${formatIndoDate(body.plannedEnd)}.`);
      } else if (body.actualStart !== undefined) {
        notify('success', body.actualStart
          ? `Mulai aktual "${stage.stage_name}" dicatat ${formatIndoDate(body.actualStart)}.`
          : `Mulai aktual "${stage.stage_name}" dikosongkan.`);
      } else if (body.actualEnd) {
        const late = stage.planned_end && body.actualEnd > stage.planned_end;
        const when = `${formatIndoDate(body.actualEnd)}${late ? ' (melewati target)' : ' (tepat waktu)'}`;
        notify('success', `"${stage.stage_name}" diselesaikan pada ${when}.`);
      } else {
        notify('success', `Realisasi "${stage.stage_name}" dibatalkan.`);
      }
    },
    onError: (err) => {
      setResetToken((t) => t + 1);
      onError(err);
    },
  });

  const docUpload = useMutation({
    mutationFn: (vars: { stage: ProgramStage; file: File }) => uploadStageDocument(programId!, vars.stage.schedule_id, vars.file),
    onSuccess: (_d, { stage, file }) => done(`Berkas "${file.name}" berhasil diunggah untuk "${stage.stage_name}".`)(),
    onError,
  });

  const docDelete = useMutation({
    mutationFn: (stage: ProgramStage) => deleteStageDocument(programId!, stage.schedule_id),
    onSuccess: (_d, stage) => done(`Berkas untuk "${stage.stage_name}" berhasil dihapus.`)(),
    onError,
  });

  const customAdd = useMutation({
    mutationFn: (draft: CustomStageDraft) =>
      addCustomStage(programId!, {
        name: draft.name.trim(),
        category: draft.category,
        order: draft.insertAfterOrder,
        targetDate: draft.targetDate,
      }),
    onSuccess: async (_d, draft) => {
      await invalidate();
      onCustomAdded();
      notify('success', `Tahapan kustom "${draft.name.trim()}" ditambahkan.`);
    },
    onError,
  });

  const customDelete = useMutation({
    mutationFn: (stage: ProgramStage) => deleteCustomStage(programId!, stage.schedule_id),
    onSuccess: (_d, stage) => done(`Tahapan tambahan "${stage.stage_name}" dihapus.`)(),
    onError,
  });

  return {
    resetToken,
    busy: [schedule, docUpload, docDelete, customAdd, customDelete].some((m) => m.isPending),
    isAddingCustom: customAdd.isPending,

    /** Revisi target: minta alasan dulu. Mengembalikan false jika dibatalkan. */
    reviseTarget(stage: ProgramStage, value: string): boolean {
      if (!value) return false;
      const reason = window.prompt(
        `Alasan revisi target "${stage.stage_name}" (${formatIndoDate(stage.planned_end)} → ${formatIndoDate(value)}):`,
      );
      if (!reason || !reason.trim()) {
        notify('error', 'Revisi target dibatalkan: alasan revisi wajib diisi.');
        return false;
      }
      schedule.mutate({ stage, body: { plannedEnd: value, reason: reason.trim() } });
      return true;
    },
    setActualEnd: (stage: ProgramStage, actualEnd: string | null) => schedule.mutate({ stage, body: { actualEnd } }),
    /** Mulai aktual (opsional, Tahap 3). Backend menolak bila setelah selesai aktual. */
    setActualStart: (stage: ProgramStage, actualStart: string | null) => schedule.mutate({ stage, body: { actualStart } }),

    uploadDocument(stage: ProgramStage, file: File | undefined) {
      if (!file) return;
      if (file.size > MAX_DOC_MB * 1024 * 1024) return notify('error', `Ukuran berkas maksimal ${MAX_DOC_MB} MB.`);
      docUpload.mutate({ stage, file });
    },
    deleteDocument(stage: ProgramStage) {
      if (window.confirm(`Hapus berkas "${stage.attached_document?.file_name}"?`)) docDelete.mutate(stage);
    },

    addCustom(draft: CustomStageDraft) {
      if (!draft.name.trim()) return notify('error', 'Nama tahapan kustom wajib diisi.');
      customAdd.mutate(draft);
    },
    deleteCustom(stage: ProgramStage) {
      if (window.confirm(`Hapus tahapan tambahan "${stage.stage_name}"?`)) customDelete.mutate(stage);
    },
  };
}

export type ProgramStageActions = ReturnType<typeof useProgramStageActions>;
