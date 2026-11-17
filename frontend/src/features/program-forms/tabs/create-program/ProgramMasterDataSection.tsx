import React from 'react';
import { FormField } from '../../shared';
import type { ProgramDraft } from './programDraft';
import type { OperatorDirektorat } from '../../../../types/auth';

const inputClass =
  'w-full bg-white border border-slate-200 rounded-2xl px-4 py-3 text-[15px] text-slate-800 focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100 placeholder:text-slate-400';
const selectClass =
  'w-full bg-white border border-slate-200 rounded-2xl px-4 py-3 text-[15px] text-slate-800 font-medium focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100';

/** Bagian 1 formulir: nama, direktorat, sumber dana, tahun, pagu, deskripsi. */
export const ProgramMasterDataSection: React.FC<{
  value: ProgramDraft;
  onChange: (patch: Partial<ProgramDraft>) => void;
  onYearChange: (year: number) => void;
  direktoratOptions: string[];
  operatorDirektorat?: OperatorDirektorat | null;
}> = ({ value, onChange, onYearChange, direktoratOptions, operatorDirektorat }) => (
  <div className="space-y-5">
    {/* Section Header */}
    <div className="flex items-start gap-3">
<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0b2447] text-sm font-semibold text-white">
        1
      </span>
      <div>
        <h4 className="text-lg font-semibold text-[#0b2447]">
          Data program
        </h4>
        <p className="mt-0.5 text-sm text-slate-500">
          Nama, direktorat pengampu, sumber dana, dan anggaran.
        </p>
      </div>
    </div>

    {/* Form Fields */}
    <div className="space-y-4">
      {/* Nama Program Strategis */}
      <FormField label="Nama program" required>
        <input
          type="text"
          placeholder="Contoh: Riset Inovasi Kemandirian Energi Panas Bumi 2026"
          value={value.nama_program}
          onChange={(e) => onChange({ nama_program: e.target.value })}
          className={inputClass}
          required
        />
      </FormField>

      {/* 3-Column Grid: Direktorat, Sumber Pendanaan, Tahun Anggaran */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField label="Direktorat pengampu">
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

        <FormField label="Sumber pendanaan">
          <select
            value={value.sumber_dana}
            onChange={(e) =>
              onChange({
                sumber_dana: e.target.value as ProgramDraft['sumber_dana'],
              })
            }
            className={selectClass}
          >
            <option value="DAPT">DAPT (Dana Abadi Perguruan Tinggi)</option>
            <option value="DAPL">DAPL (Dana Abadi Penelitian)</option>
            <option value="APBN">APBN (Anggaran Pendapatan dan Belanja Negara)</option>
          </select>
        </FormField>

        <FormField label="Tahun anggaran">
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

      {/* Pagu Anggaran Program */}
      <FormField label="Pagu anggaran (opsional)">
        <div className="flex items-center overflow-hidden rounded-2xl border border-slate-200 bg-white focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100">
          <span className="flex shrink-0 items-center border-r border-slate-100 bg-slate-50 px-4 py-3 text-sm font-semibold text-blue-600">
            Rp
          </span>
          <input
            type="number"
            min={0}
            step="1000000"
            placeholder="Kosongkan untuk memakai total dana disetujui proposal"
            value={value.pagu}
            onChange={(e) => onChange({ pagu: e.target.value })}
            className="w-full bg-transparent px-4 py-3 text-[15px] text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
        </div>
      </FormField>

      {/* Deskripsi & Ruang Lingkup Program */}
      <FormField label="Deskripsi & ruang lingkup">
        <textarea
          rows={3}
          placeholder="Jelaskan fokus riset strategis, luaran target, dan urgensi program..."
          value={value.deskripsi}
          onChange={(e) => onChange({ deskripsi: e.target.value })}
          className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-[15px] text-slate-800 focus:border-blue-400 focus:outline-none focus:ring-4 focus:ring-blue-100 placeholder:text-slate-400"
        />
      </FormField>
    </div>
  </div>
);
