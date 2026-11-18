import React, { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import type { PlanNodeInput } from '../../../types/programPlan';
import { PlanDialog, inputClass, labelClass } from './planShared';

/** Form milestone / sub-milestone (judul, deskripsi, target). */
export const PlanNodeForm: React.FC<{
  kind: 'milestone' | 'sub-milestone';
  context?: string;
  initial?: { title: string; description: string | null; target_date: string | null };
  busy: boolean;
  error?: string | null;
  onSave: (input: PlanNodeInput) => void;
  onClose: () => void;
}> = ({ kind, context, initial, busy, error, onSave, onClose }) => {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [targetDate, setTargetDate] = useState(initial?.target_date ?? '');
  const label = kind === 'milestone' ? 'milestone program' : 'sub-milestone';

  return (
    <PlanDialog
      title={`${initial ? 'Ubah' : 'Tambah'} ${label}`}
      subtitle={context}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ title: title.trim(), description: description.trim() || null, targetDate: targetDate || null });
      }}
      footer={(
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Batal</Button>
          <Button type="submit" isLoading={busy}>Simpan</Button>
        </>
      )}
    >
      <label className={labelClass}>
        Judul
        <input autoFocus required maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </label>
      <label className={labelClass}>
        Deskripsi (opsional)
        <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputClass} resize-y`} />
      </label>
      <label className={labelClass}>
        Target (opsional)
        <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className={inputClass} />
      </label>
    </PlanDialog>
  );
};
