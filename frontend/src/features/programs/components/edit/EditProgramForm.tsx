import React from 'react';
import { Save } from 'lucide-react';
import { FormField } from '../../../../components/ui/FormField';
import { formatRupiah } from '../../../../lib/format';
import { DirektoratField } from './DirektoratField';
import type { ProgramFormState } from './programForm';

const inputClass =
  'w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500';

export const EditProgramForm: React.FC<{
  form: ProgramFormState;
  onFieldChange: <K extends keyof ProgramFormState>(key: K, value: ProgramFormState[K]) => void;
  direktoratOptions: string[];
  totalDanaProposal: number;
  error: string | null;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}> = ({ form, onFieldChange: set, direktoratOptions, totalDanaProposal, error, saving, onSubmit, onCancel }) => {
  const paguHint =
    form.pagu.trim() !== '' && Number.isFinite(Number(form.pagu))
      ? `= ${formatRupiah(Number(form.pagu))}`
      : `Tanpa pagu, anggaran = total dana proposal (${formatRupiah(totalDanaProposal)}).`;

  return (
    <form onSubmit={onSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
      <FormField label="Nama Program" htmlFor="ep-name" required>
        <input id="ep-name" className={inputClass} value={form.name} maxLength={255} onChange={(e) => set('name', e.target.value)} />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <DirektoratField
          value={form.direktorat}
          options={direktoratOptions}
          inputClass={inputClass}
          onChange={(v) => set('direktorat', v)}
        />
        <FormField label="Sumber Pendanaan" htmlFor="ep-dana">
          <select
            id="ep-dana"
            className={inputClass}
            value={form.sumberDana}
            onChange={(e) => set('sumberDana', e.target.value as ProgramFormState['sumberDana'])}
          >
            <option value="DAPT">DAPT (Dana Abadi Perguruan Tinggi)</option>
            <option value="DAPL">DAPL (Dana Abadi Penelitian)</option>
          </select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <FormField label="Tahun Anggaran" htmlFor="ep-tahun">
          <input
            id="ep-tahun"
            type="number"
            min={2000}
            max={2100}
            className={inputClass}
            value={form.tahunAnggaran}
            onChange={(e) => set('tahunAnggaran', e.target.value)}
          />
        </FormField>
        <FormField label="Pagu Anggaran Program (Rp)" htmlFor="ep-pagu" className="sm:col-span-2">
          <input
            id="ep-pagu"
            type="number"
            min={0}
            step={1}
            className={inputClass}
            value={form.pagu}
            placeholder="Kosongkan = pakai total dana proposal"
            onChange={(e) => set('pagu', e.target.value)}
          />
          <p className="text-[11px] text-slate-500">{paguHint}</p>
        </FormField>
      </div>

      <FormField label="Deskripsi & Ruang Lingkup" htmlFor="ep-desk">
        <textarea id="ep-desk" rows={4} className={inputClass} value={form.deskripsi} onChange={(e) => set('deskripsi', e.target.value)} />
      </FormField>

      <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
        Status program (Perumusan / Pelaksanaan / Selesai) dihitung otomatis dari realisasi tahapan. Untuk mengubah jadwal,
        gunakan tab <strong>Update Tahapan & Progres Program</strong>.
      </p>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
          {error}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-600/20 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
        </button>
      </div>
    </form>
  );
};
