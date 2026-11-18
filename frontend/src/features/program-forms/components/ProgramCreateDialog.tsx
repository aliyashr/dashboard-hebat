import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import type { Notify } from '../shared';
import { CreateProgramTab } from '../tabs/create-program/CreateProgramTab';

/**
 * Pop-up "Buat program baru": formulir CreateProgramTab (perilaku & validasi sama) dalam dialog
 * bergaya sama dengan form "Tambah tugas" dan "Edit Detail Program". Tertutup otomatis setelah program dibuat.
 */
export const ProgramCreateDialog: React.FC<{ notify: Notify; onClose: () => void }> = ({ notify, onClose }) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-sm sm:p-6"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-program-title"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id="create-program-title" className="text-lg font-bold text-slate-900">Buat Program Baru</h2>
            <p className="mt-1 text-xs text-slate-500">Isi data program, lalu periksa jadwal tahapannya.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
            <X className="h-5 w-5" />
          </button>
        </div>
        <CreateProgramTab notify={notify} variant="dialog" onCreated={onClose} onCancel={onClose} />
      </section>
    </div>
  );
};
