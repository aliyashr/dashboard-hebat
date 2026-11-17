import React, { useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronRight, FileText, Paperclip, Pencil, Trash2, Upload, User, Users } from 'lucide-react';
import { ProtectedFileLink } from '../../../components/ui/ProtectedFileLink';
import type { ProgramTask, ProgramTaskStatus } from '../../../types/programPlan';
import { PRIORITY_LABEL, PRIORITY_STYLE, STATUS_LABEL, STATUS_STYLE, formatDate } from './planShared';

const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.zip';

/**
 * Satu baris tugas: status dapat diubah langsung (pengelola atau PIC), detail (deskripsi & dokumen) dibuka di tempat.
 */
export const TaskRow: React.FC<{
  task: ProgramTask;
  busy?: boolean;
  /** Konteks tambahan di bawah judul (dipakai Tugas Saya: program › milestone › sub-milestone). */
  context?: React.ReactNode;
  onStatus: (status: ProgramTaskStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
  onUpload: (file: File) => void;
  onDeleteDocument: (documentId: string, fileName: string) => void;
}> = ({ task, busy, context, onStatus, onEdit, onDelete, onUpload, onDeleteDocument }) => {
  const [open, setOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { permissions } = task;
  const canStatus = permissions.can_edit_fields.includes('status');
  const canEdit = permissions.can_edit_fields.length > 0;
  const detailId = `task-detail-${task.id}`;

  return (
    <li className={`rounded-xl border bg-white ${task.is_late ? 'border-rose-200' : 'border-slate-200'}`}>
      <div className="flex flex-wrap items-start gap-3 px-3 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={detailId}
          aria-label={`${open ? 'Tutup' : 'Buka'} detail tugas ${task.title}`}
          className="mt-0.5 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>

        <div className="min-w-0 flex-1">
          <p className={`text-sm font-semibold ${task.status === 'SELESAI' ? 'text-slate-500 line-through' : 'text-slate-900'}`}>{task.title}</p>
          {context && <div className="mt-0.5 text-xs text-slate-500">{context}</div>}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className={`rounded-full px-2 py-0.5 font-semibold ${PRIORITY_STYLE[task.priority]}`}>{PRIORITY_LABEL[task.priority]}</span>
            {task.assigned_unit && <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{task.assigned_unit.name}</span>}
            <span className="inline-flex items-center gap-1"><User className="h-3.5 w-3.5" />{task.pic?.name ?? 'Belum ada PIC'}</span>
            {(task.start_date || task.due_date) && (
              <span className={`inline-flex items-center gap-1 ${task.is_late ? 'font-semibold text-rose-700' : ''}`}>
                <CalendarDays className="h-3.5 w-3.5" />
                {task.start_date ? `${formatDate(task.start_date)} – ` : ''}{formatDate(task.due_date) ?? 'tanpa tenggat'}
                {task.is_late && ' · terlambat'}
              </span>
            )}
            {task.documents.length > 0 && <span className="inline-flex items-center gap-1"><Paperclip className="h-3.5 w-3.5" />{task.documents.length}</span>}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {canStatus ? (
            <select
              value={task.status}
              disabled={busy}
              onChange={(e) => onStatus(e.target.value as ProgramTaskStatus)}
              aria-label={`Status tugas ${task.title}`}
              className={`rounded-lg border px-2 py-1 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-100 ${STATUS_STYLE[task.status]}`}
            >
              {(Object.keys(STATUS_LABEL) as ProgramTaskStatus[]).map((key) => <option key={key} value={key}>{STATUS_LABEL[key]}</option>)}
            </select>
          ) : (
            <span className={`rounded-lg border px-2 py-1 text-xs font-semibold ${STATUS_STYLE[task.status]}`}>{STATUS_LABEL[task.status]}</span>
          )}
          {canEdit && (
            <button type="button" onClick={onEdit} disabled={busy} aria-label={`Ubah tugas ${task.title}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700 disabled:opacity-50">
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {permissions.can_delete && (
            <button type="button" onClick={onDelete} disabled={busy} aria-label={`Hapus tugas ${task.title}`} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {open && (
        <div id={detailId} className="space-y-3 border-t border-slate-100 px-10 py-3 text-sm">
          <p className="whitespace-pre-wrap text-slate-700">{task.description || <span className="text-slate-400">Tanpa deskripsi.</span>}</p>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Dokumen pendukung</p>
            {task.documents.length ? (
              <ul className="mt-2 space-y-1.5">
                {task.documents.map((doc) => (
                  <li key={doc.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <ProtectedFileLink url={doc.file_url} fileName={doc.file_name} className="inline-flex min-w-0 items-center gap-2 text-blue-700 hover:underline">
                      <FileText className="h-4 w-4 shrink-0" /><span className="truncate">{doc.file_name}</span>
                    </ProtectedFileLink>
                    {doc.can_delete && (
                      <button type="button" disabled={busy} onClick={() => onDeleteDocument(doc.id, doc.file_name)} aria-label={`Hapus dokumen ${doc.file_name}`} className="rounded p-1 text-slate-400 hover:text-rose-600 disabled:opacity-50">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-1 text-xs text-slate-400">Belum ada dokumen.</p>}
            {permissions.can_add_documents && (
              <>
                <input
                  ref={fileInput}
                  type="file"
                  accept={ACCEPT}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUpload(file);
                    e.target.value = '';
                  }}
                />
                <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 disabled:opacity-50">
                  <Upload className="h-3.5 w-3.5" /> Unggah dokumen (maks. 10 MB)
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </li>
  );
};
