import React, { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { STAGE_CATEGORIES } from './constants';
import { FIELD_INPUT, Field } from './formFields';
import type { CustomStageDraft } from './types';

/**
 * Modal tambah tahapan kustom (dipakai saat buat program & update program), bergaya sama dengan form Tambah tugas.
 * z-index di atas dialog Buat Program (z-[100]) karena bisa dibuka dari dalamnya.
 */
export const CustomStageModal: React.FC<{
  initial: CustomStageDraft;
  afterOptions: { order: number; label: string }[];
  submitting?: boolean;
  onSubmit: (draft: CustomStageDraft) => void;
  onClose: () => void;
}> = ({ initial, afterOptions, submitting, onSubmit, onClose }) => {
  const [draft, setDraft] = useState<CustomStageDraft>(initial);
  const patch = (p: Partial<CustomStageDraft>) => setDraft((current) => ({ ...current, ...p }));

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-sm sm:p-6"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !submitting) onClose(); }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="custom-stage-title" className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation(); // jangan ikut men-submit form induk (Buat Program) lewat portal/bubbling
            onSubmit(draft);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
            <div>
              <h3 id="custom-stage-title" className="text-lg font-bold text-slate-900">Tambah tahapan kustom</h3>
              <p className="mt-1 text-xs text-slate-500">Tahap tambahan di luar template, disisipkan setelah tahap yang dipilih.</p>
            </div>
            <button type="button" onClick={onClose} disabled={submitting} aria-label="Tutup" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <Field label="Nama tahapan" htmlFor="cs-name" required>
              <input
                id="cs-name"
                type="text"
                required
                autoFocus
                value={draft.name}
                onChange={(e) => patch({ name: e.target.value })}
                placeholder="Contoh: Rapat Koordinasi Mitra Industri"
                className={FIELD_INPUT}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Kategori" htmlFor="cs-category">
                <select id="cs-category" value={draft.category} onChange={(e) => patch({ category: e.target.value })} className={FIELD_INPUT}>
                  {STAGE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Target tanggal" htmlFor="cs-date" required>
                <input id="cs-date" type="date" required value={draft.targetDate} onChange={(e) => patch({ targetDate: e.target.value })} className={FIELD_INPUT} />
              </Field>
            </div>

            <Field label="Sisipkan setelah" htmlFor="cs-after">
              <select id="cs-after" value={draft.insertAfterOrder} onChange={(e) => patch({ insertAfterOrder: Number(e.target.value) })} className={FIELD_INPUT}>
                {afterOptions.map((o) => <option key={o.order} value={o.order}>{o.label}</option>)}
              </select>
            </Field>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Batal</Button>
            <Button type="submit" isLoading={submitting}>Tambahkan tahapan</Button>
          </div>
        </form>
      </section>
    </div>
  );
};
