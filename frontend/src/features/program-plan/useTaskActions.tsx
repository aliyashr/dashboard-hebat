// Aksi tugas yang dipakai pohon rencana kerja dan halaman Tugas Saya (status, dokumen, hapus).
import React, { useState } from 'react';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { getErrorMessage } from '../../lib/api';
import {
  useArchiveProgramTask,
  useArchiveTaskDocument,
  useUpdateProgramTask,
  useUploadTaskDocument,
} from '../../hooks/queries/programPlan';
import type { ProgramTask, ProgramTaskPatch, ProgramTaskStatus } from '../../types/programPlan';

export type Notify = (variant: 'success' | 'error', message: string) => void;

type Pending = { kind: 'task'; task: ProgramTask } | { kind: 'document'; id: string; name: string } | null;

export function useTaskActions(notify: Notify) {
  const updateTask = useUpdateProgramTask();
  const archiveTask = useArchiveProgramTask();
  const uploadDocument = useUploadTaskDocument();
  const archiveDocument = useArchiveTaskDocument();
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);

  /** Mengembalikan null bila sukses, atau pesan galat. `silentError` = pemanggil menampilkan galat sendiri. */
  const run = async (taskId: string, action: () => Promise<unknown>, success: string, silentError = false): Promise<string | null> => {
    setBusyTaskId(taskId);
    try {
      await action();
      notify('success', success);
      return null;
    } catch (error) {
      const message = getErrorMessage(error);
      if (!silentError) notify('error', message);
      return message;
    } finally {
      setBusyTaskId(null);
    }
  };

  const patchTask = (task: ProgramTask, patch: ProgramTaskPatch, success = 'Tugas berhasil diperbarui.', silentError = false) =>
    run(task.id, () => updateTask.mutateAsync({ id: task.id, patch }), success, silentError);

  const confirmBusy = archiveTask.isPending || archiveDocument.isPending;
  const confirm = pending && (
    <ConfirmModal
      open
      busy={confirmBusy}
      title={pending.kind === 'task' ? 'Hapus tugas?' : 'Hapus dokumen?'}
      message={pending.kind === 'task'
        ? <>Tugas <strong>{pending.task.title}</strong> akan diarsipkan dan tidak lagi dihitung dalam progres.</>
        : <>Dokumen <strong>{pending.name}</strong> akan dihapus dari tugas ini.</>}
      onCancel={() => setPending(null)}
      onConfirm={async () => {
        const current = pending;
        // Selalu tutup: galat tampil sebagai pesan di halaman (tidak tertutup latar dialog).
        if (current.kind === 'task') await run(current.task.id, () => archiveTask.mutateAsync(current.task.id), 'Tugas berhasil dihapus.');
        else await run(current.id, () => archiveDocument.mutateAsync(current.id), 'Dokumen berhasil dihapus.');
        setPending(null);
      }}
    />
  );

  return {
    busyTaskId,
    isSaving: updateTask.isPending,
    patchTask,
    setStatus: (task: ProgramTask, status: ProgramTaskStatus) => patchTask(task, { status }, 'Status tugas diperbarui.'),
    upload: (task: ProgramTask, file: File) =>
      run(task.id, () => uploadDocument.mutateAsync({ taskId: task.id, file }), 'Dokumen berhasil diunggah.'),
    askDeleteTask: (task: ProgramTask) => setPending({ kind: 'task', task }),
    askDeleteDocument: (id: string, name: string) => setPending({ kind: 'document', id, name }),
    confirm: confirm as React.ReactNode,
  };
}

/** Pesan sukses/gagal sederhana yang hilang sendiri. */
export function useFlash() {
  const [flash, setFlash] = useState<{ variant: 'success' | 'error'; message: string } | null>(null);
  const notify: Notify = (variant, message) => {
    setFlash({ variant, message });
    window.setTimeout(() => setFlash((current) => (current?.message === message ? null : current)), 4000);
  };
  return { flash, notify, clear: () => setFlash(null) };
}
