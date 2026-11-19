// Dialog halaman tim: milestone custom (+ Milestone / ubah) dan revisi deadline tahap (wajib alasan NCE).
import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import type { BoardMilestone } from '../../../types/workspace';
import { SoftDialog, dateLabel, softInput } from './ui';

export interface CustomMilestoneValues {
  title: string;
  description: string;
  targetDate: string;
}

export const CustomMilestoneDialog: React.FC<{
  milestone?: BoardMilestone;
  busy: boolean;
  onSave: (values: CustomMilestoneValues) => Promise<boolean>;
  onArchive?: () => Promise<boolean>;
  onClose: () => void;
}> = ({ milestone, busy, onSave, onArchive, onClose }) => {
  const [values, setValues] = useState<CustomMilestoneValues>({
    title: milestone?.title ?? '',
    description: milestone?.description ?? '',
    targetDate: milestone?.deadline ?? '',
  });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await onSave({ ...values, title: values.title.trim() })) onClose();
  };
  return (
    <SoftDialog title={milestone ? 'Ubah milestone' : 'Milestone baru'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          Judul
          <input required autoFocus maxLength={200} value={values.title} onChange={(e) => setValues({ ...values, title: e.target.value })} className={`${softInput} mt-1`} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Deskripsi (opsional)
          <textarea rows={3} value={values.description} onChange={(e) => setValues({ ...values, description: e.target.value })} className={`${softInput} mt-1 resize-y`} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Deadline
          <input required type="date" value={values.targetDate} onChange={(e) => setValues({ ...values, targetDate: e.target.value })} className={`${softInput} mt-1`} />
        </label>
        <p className="text-xs text-slate-500">Milestone ini hanya tampil di tim Anda. Cocok untuk pekerjaan harian atau bulanan di luar program.</p>
        <div className="flex flex-wrap justify-between gap-2">
          {milestone && onArchive ? (
            <Button type="button" variant="outline" className="text-rose-700" onClick={async () => { if (window.confirm('Arsipkan milestone ini? Semua to-do harus sudah selesai.') && await onArchive()) onClose(); }}>Arsipkan</Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
            <Button type="submit" isLoading={busy}>Simpan</Button>
          </div>
        </div>
      </form>
    </SoftDialog>
  );
};

export const ReviseDeadlineDialog: React.FC<{
  milestone: BoardMilestone;
  busy: boolean;
  onSave: (targetDate: string, reason: string) => Promise<boolean>;
  onClose: () => void;
}> = ({ milestone, busy, onSave, onClose }) => {
  const [targetDate, setTargetDate] = useState(milestone.deadline ?? '');
  const [reason, setReason] = useState('');
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await onSave(targetDate, reason.trim())) onClose();
  };
  return (
    <SoftDialog title="Revisi deadline tahap" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          <strong>{milestone.title}</strong> ({milestone.program?.name}). Deadline sekarang {milestone.deadline ? dateLabel(milestone.deadline) : 'belum diatur'}.
          Revisi ini mengubah target tahap di program dan tercatat sebagai NCE.
        </p>
        <label className="block text-sm font-medium text-slate-700">
          Deadline baru
          <input required type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={`${softInput} mt-1`} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Alasan revisi (NCE)
          <textarea required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={`${softInput} mt-1 resize-y`} />
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
          <Button type="submit" isLoading={busy}>Simpan revisi</Button>
        </div>
      </form>
    </SoftDialog>
  );
};
