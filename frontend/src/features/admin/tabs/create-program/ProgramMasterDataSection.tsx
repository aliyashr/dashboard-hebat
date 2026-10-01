import React from 'react';
import { FileText } from 'lucide-react';
import { formatRupiah } from '../../../../lib/format';
import { FormField } from '../../shared';
import type { ProgramDraft } from './programDraft';
import type { OperatorDirektorat } from '../../../../types/auth';

const inputClass =
  'w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500';
const selectClass =
  'w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500';

/** Bagian 1 formulir: nama, direktorat, sumber dana, tahun, pagu, deskripsi. */
export const ProgramMasterDataSection: React.FC<{
  value: ProgramDraft;
  onChange: (patch: Partial<ProgramDraft>) => void;
  onYearChange: (year: number) => void;
  direktoratOptions: string[];
  operatorDirektorat?: OperatorDirektorat | null;
}> = ({ value, onChange, onYearChange, direktoratOptions, operatorDirektorat }) => (
  <div className="space-y-4 bg-slate-50/70 p-5 rounded-2xl border border-slate-200/80">
    <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
      <FileText className="w-4 h-4 text-blue-600" />
      1. Data Induk Program
    </h4>

    <FormField label="Nama Program Strategis" required>
      <input
        type="text"
        placeholder="Contoh: Riset Inovasi Kemandirian Energi Panas Bumi 2026"
        value={value.nama_program}
        onChange={(e) => onChange({ nama_program: e.target.value })}
        className={inputClass}
        required
      />
    </FormField>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <FormField label="Direktorat Pengampu">
        <select
          value={operatorDirektorat || value.direktorat}
          onChange={(e) => onChange({ direktorat: e.target.value })}
          disabled={Boolean(operatorDirektorat)}
          className={`${selectClass} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500`}
        >
          {direktoratOptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </FormField>

      <FormField label="Sumber Pendanaan">
        <select
          value={value.sumber_dana}
          onChange={(e) => onChange({ sumber_dana: e.target.value as ProgramDraft['sumber_dana'] })}
          className={selectClass}
        >
          <option value="DAPT">DAPT (Dana Abadi Perguruan Tinggi)</option>
          <option value="DAPL">DAPL (Dana Abadi Penelitian)</option>
          <option value="APBN">APBN (Anggaran Pendapatan dan Belanja Negara)</option>
        </select>
      </FormField>

      <FormField label="Tahun Anggaran">
        <input
          type="number"
          min={2000}
          max={2100}
          value={value.tahun_pelaksanaan}
          onChange={(e) => onYearChange(Number(e.target.value))}
          className={`${inputClass} font-semibold`}
        />
      </FormField>
    </div>

    <FormField label="Pagu Anggaran Program (Rp)">
      <input
        type="number"
        min={0}
        step="1000000"
        placeholder="Kosongkan untuk memakai total dana disetujui proposal"
        value={value.pagu}
        onChange={(e) => onChange({ pagu: e.target.value })}
        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 font-extrabold text-blue-700"
      />
      <span className="text-[11px] text-slate-400">
        {value.pagu === '' ? (
          'Jika kosong, anggaran program dihitung dari total dana disetujui seluruh proposalnya.'
        ) : (
          <>
            Format: <strong>{formatRupiah(Number(value.pagu))}</strong>
          </>
        )}
      </span>
    </FormField>

    <FormField label="Deskripsi & Ruang Lingkup Program">
      <textarea
        rows={2}
        placeholder="Jelaskan fokus riset strategis, luaran target, dan urgensi program..."
        value={value.deskripsi}
        onChange={(e) => onChange({ deskripsi: e.target.value })}
        className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
      ></textarea>
    </FormField>
  </div>
);
