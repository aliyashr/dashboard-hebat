import React, { useState } from 'react';
import { X } from 'lucide-react';
import { STAGE_CATEGORIES } from './constants';
import { FormField } from '../../../components/ui/FormField';
import type { CustomStageDraft } from './types';

const selectClass =
  'w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500';

/** Modal tambah tahapan kustom (dipakai saat buat program & update program). */
export const CustomStageModal: React.FC<{
  initial: CustomStageDraft;
  afterOptions: { order: number; label: string }[];
  submitting?: boolean;
  onSubmit: (draft: CustomStageDraft) => void;
  onClose: () => void;
}> = ({ initial, afterOptions, submitting, onSubmit, onClose }) => {
  const [draft, setDraft] = useState<CustomStageDraft>(initial);
  const patch = (p: Partial<CustomStageDraft>) => setDraft({ ...draft, ...p });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fadeIn">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(draft);
        }}
        className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">Tambah Tahapan Kustom</h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className="text-slate-500 hover:text-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <FormField label="Nama Tahapan" required>
          <input
            type="text"
            required
            value={draft.name}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder="Contoh: Rapat Koordinasi Mitra Industri"
            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Kategori">
            <select value={draft.category} onChange={(e) => patch({ category: e.target.value })} className={selectClass}>
              {STAGE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Target Tanggal" required>
            <input
              type="date"
              required
              value={draft.targetDate}
              onChange={(e) => patch({ targetDate: e.target.value })}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </FormField>
        </div>

        <FormField label="Sisipkan Setelah">
          <select
            value={draft.insertAfterOrder}
            onChange={(e) => patch({ insertAfterOrder: Number(e.target.value) })}
            className={selectClass}
          >
            {afterOptions.map((o) => (
              <option key={o.order} value={o.order}>
                {o.label}
              </option>
            ))}
          </select>
        </FormField>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Menyimpan...' : 'Tambahkan Tahapan'}
          </button>
        </div>
      </form>
    </div>
  );
};
