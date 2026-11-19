// "To-do belum ada tim" dari milestone program (redesign-milestone.md D.2c): koordinator mengambil ke timnya
// atau meng-assign ke tim lain yang memenuhi syarat (tim direktorat pemilik atau tim Setditjen).
import React, { useState } from 'react';
import { Inbox } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import type { UserRef } from '../../../types/common';
import type { Task } from '../../../types/workspace';
import { SoftDialog, SoftPanel, dateLabel, softInput } from './ui';

export const UnassignedTasks: React.FC<{
  tasks: Task[];
  teamId: string;
  teamName: string;
  picOptions: UserRef[];
  otherTeams: { id: string; name: string }[];
  busy: boolean;
  onOpenTask: (id: string) => void;
  onAssign: (task: Task, unitId: string, picUserId: string | null) => Promise<boolean>;
}> = ({ tasks, teamId, teamName, picOptions, otherTeams, busy, onOpenTask, onAssign }) => {
  const [target, setTarget] = useState<Task | null>(null);
  const [unitId, setUnitId] = useState(teamId);
  const [picUserId, setPicUserId] = useState('');
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? tasks : tasks.slice(0, 8);

  const open = (task: Task) => { setTarget(task); setUnitId(teamId); setPicUserId(''); };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!target) return;
    const ok = await onAssign(target, unitId, unitId === teamId && picUserId ? picUserId : null);
    if (ok) setTarget(null);
  };

  return (
    <SoftPanel id="belum-ada-tim" title="To-do belum ada tim" subtitle={`${tasks.length} to-do dari milestone program menunggu diambil`}>
      {tasks.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-slate-500"><Inbox className="h-4 w-4" /> Semua to-do program sudah dipegang tim.</p>
      ) : (
        <>
          <ul className="space-y-2">
            {visible.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200/80">
                <button type="button" onClick={() => onOpenTask(task.id)} className="min-w-0 flex-1 text-left">
                  <span className="block text-sm font-semibold text-slate-800">{task.title}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {task.milestone?.program_name}{task.milestone?.direktorat ? ` (${task.milestone.direktorat})` : ''}
                    {task.due_date && <> · <span className={task.is_late ? 'font-semibold text-red-600' : ''}>{dateLabel(task.due_date)}</span></>}
                  </span>
                </button>
                {task.permissions.can_assign && (
                  <Button size="sm" variant="outline" onClick={() => open(task)}>Ambil / assign</Button>
                )}
              </li>
            ))}
          </ul>
          {tasks.length > 8 && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-3 text-sm font-semibold text-blue-700 hover:underline">
              {showAll ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${tasks.length})`}
            </button>
          )}
        </>
      )}

      {target && (
        <SoftDialog title="Ambil atau assign to-do" onClose={() => setTarget(null)}>
          <form onSubmit={submit} className="space-y-4">
            <p className="text-sm text-slate-600"><strong>{target.title}</strong><br />{target.milestone?.program_name}</p>
            <label className="block text-sm font-medium text-slate-700">
              Tim
              <select value={unitId} onChange={(e) => setUnitId(e.target.value)} className={`${softInput} mt-1`}>
                <option value={teamId}>{teamName} (tim ini)</option>
                {otherTeams.filter((t) => t.id !== teamId).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            {unitId === teamId ? (
              <label className="block text-sm font-medium text-slate-700">
                PIC (opsional)
                <select value={picUserId} onChange={(e) => setPicUserId(e.target.value)} className={`${softInput} mt-1`}>
                  <option value="">Pilih nanti</option>
                  {picOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
            ) : (
              <p className="text-xs text-slate-500">PIC dipilih oleh koordinator tim tujuan.</p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setTarget(null)}>Batal</Button>
              <Button type="submit" isLoading={busy}>Simpan</Button>
            </div>
          </form>
        </SoftDialog>
      )}
    </SoftPanel>
  );
};
