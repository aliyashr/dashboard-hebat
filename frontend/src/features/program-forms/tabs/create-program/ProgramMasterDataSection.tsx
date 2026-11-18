import React from 'react';
import { FIELD_INPUT, Field } from '../../shared/formFields';
import type { ProgramDraft } from './programDraft';
import type { OperatorDirektorat } from '../../../../types/auth';

/** Bagian 1 formulir: nama, direktorat, sumber dana, tahun, pagu, deskripsi (gaya sama dengan form Tambah tugas). */
export const ProgramMasterDataSection: React.FC<{
  value: ProgramDraft;
  onChange: (patch: Partial<ProgramDraft>) => void;
  onYearChange: (year: number) => void;
  direktoratOptions: string[];
  operatorDirektorat?: OperatorDirektorat | null;
}> = ({ value, onChange, onYearChange, direktoratOptions, operatorDirektorat }) => (
  <section className="space-y-4" aria-labelledby="cp-data-title">
    <h3 id="cp-data-title" className="text-sm font-bold text-slate-800">1. Data program</h3>

    <Field label="Nama program" htmlFor="cp-name" required>
      <input
        id="cp-name"
        type="text"
        autoFocus
        required
        maxLength={255}
        placeholder="Contoh: Riset Inovasi Kemandirian Energi Panas Bumi 2026"
        value={value.nama_program}
        onChange={(e) => onChange({ nama_program: e.target.value })}
        className={FIELD_INPUT}
      />
    </Field>

    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Field label="Direktorat pengampu" htmlFor="cp-dir">
        <select
          id="cp-dir"
          value={operatorDirektorat || value.direktorat}
          onChange={(e) => onChange({ direktorat: e.target.value })}
          disabled={Boolean(operatorDirektorat)}
          className={FIELD_INPUT}
        >
          {direktoratOptions.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </Field>

      <Field label="Sumber pendanaan" htmlFor="cp-dana">
        <select
          id="cp-dana"
          value={value.sumber_dana}
          onChange={(e) => onChange({ sumber_dana: e.target.value as ProgramDraft['sumber_dana'] })}
          className={FIELD_INPUT}
        >
          <option value="DAPT">DAPT (Dana Abadi Perguruan Tinggi)</option>
          <option value="DAPL">DAPL (Dana Abadi Penelitian)</option>
          <option value="APBN">APBN (Anggaran Pendapatan dan Belanja Negara)</option>
        </select>
      </Field>

      <Field label="Tahun anggaran" htmlFor="cp-tahun">
        <input
          id="cp-tahun"
          type="number"
          min={2000}
          max={2100}
          value={value.tahun_pelaksanaan}
          onChange={(e) => onYearChange(Number(e.target.value))}
          className={FIELD_INPUT}
        />
      </Field>
    </div>

    <Field label="Pagu anggaran (Rp, opsional)" htmlFor="cp-pagu" hint="Kosongkan untuk memakai total dana disetujui proposal.">
      <input
        id="cp-pagu"
        type="number"
        min={0}
        step="1000000"
        placeholder="Contoh: 5000000000"
        value={value.pagu}
        onChange={(e) => onChange({ pagu: e.target.value })}
        className={FIELD_INPUT}
      />
    </Field>

    <Field label="Deskripsi & ruang lingkup (opsional)" htmlFor="cp-desk">
      <textarea
        id="cp-desk"
        rows={3}
        placeholder="Jelaskan fokus riset strategis, luaran target, dan urgensi program..."
        value={value.deskripsi}
        onChange={(e) => onChange({ deskripsi: e.target.value })}
        className={`${FIELD_INPUT} resize-y`}
      />
    </Field>
  </section>
);
