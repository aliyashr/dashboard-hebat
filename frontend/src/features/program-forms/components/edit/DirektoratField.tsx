import React from 'react';
import { FormField } from '../../../../components/ui/FormField';

/**
 * Direktorat pemilik program: pilih dari daftar.
 * Tahap 0 (keputusan 4): pemilik program hanya DPPM, DHK, DBTPP, sehingga opsi
 * "Ketik direktorat lain" dihapus. Pilihan berasal dari useManageableDirektorats.
 */
export const DirektoratField: React.FC<{
  value: string;
  options: string[];
  inputClass: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}> = ({ value, options, inputClass, onChange, disabled = false }) => (
  <FormField label="Direktorat" htmlFor="ep-dir" required>
    <select
      id="ep-dir"
      className={`${inputClass} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500`}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((d) => (
        <option key={d} value={d}>
          {d}
        </option>
      ))}
    </select>
  </FormField>
);
