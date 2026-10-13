import React from 'react';
import { FormField } from '../../shared';
import type { ProgramDraft } from './programDraft';
import type { OperatorDirektorat } from '../../../../types/auth';

const inputClass =
  'w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400';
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
  <div className="space-y-5">
    {/* Section Header */}
    <div className="flex items-start gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f59e0b] text-xs font-black text-white">
        1
      </span>
      <div>
        <h4 className="text-sm font-bold text-slate-900 sm:text-base">
          Data Induk Program
        </h4>
        <p className="mt-0.5 text-xs text-slate-400">
          Informasi dasar program strategis
        </p>
      </div>
    </div>

    {/* Form Fields */}
    <div className="space-y-4">
      {/* Nama Program Strategis */}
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

      {/* 3-Column Grid: Direktorat, Sumber Pendanaan, Tahun Anggaran */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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

      {/* Pagu Anggaran Program */}
      <FormField label="Pagu Anggaran Program (Rp)">
        <div className="flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-blue-500">
          <span className="flex items-center px-4 py-2.5 text-xs font-bold text-blue-600 border-r border-slate-100 bg-slate-50/70 shrink-0">
            Rp
          </span>
          <input
            type="number"
            min={0}
            step="1000000"
            placeholder="Kosongkan untuk memakai total dana disetujui proposal"
            value={value.pagu}
            onChange={(e) => onChange({ pagu: e.target.value })}
            className="w-full bg-transparent px-3 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
        </div>
      </FormField>

      {/* Deskripsi & Ruang Lingkup Program */}
      <FormField label="Deskripsi & Ruang Lingkup Program">
        <textarea
          rows={3}
          placeholder="Jelaskan fokus riset strategis, luaran target, dan urgensi program..."
          value={value.deskripsi}
          onChange={(e) => onChange({ deskripsi: e.target.value })}
          className="w-full bg-white border border-slate-200 rounded-xl p-3.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder:text-slate-400"
        />
      </FormField>
    </div>
  </div>
);
