import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import type { Notify } from '../shared';
import { CreateProgramTab } from '../tabs/create-program/CreateProgramTab';

/**
 * Pop-up "Buat program baru": formulir CreateProgramTab (perilaku & validasi sama) dalam dialog.
 * Tertutup otomatis setelah program berhasil dibuat.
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
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-slate-950/40 p-3 backdrop-blur-sm sm:p-8" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="create-program-title" className="relative my-auto w-full max-w-3xl rounded-[32px] bg-white p-6 shadow-2xl sm:p-8">
        <div className="mb-7 flex items-start justify-between gap-4">
          <div>
            <h2 id="create-program-title" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Buat Program Baru</h2>
            <p className="mt-1 text-[15px] text-slate-500">Dua langkah: isi data program, lalu periksa jadwal tahapannya.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <CreateProgramTab notify={notify} variant="dialog" onCreated={onClose} onCancel={onClose} />
      </section>
    </div>
  );
};
