import React, { useState } from 'react';
import { FormField } from '../../../../components/ui/FormField';

/** Direktorat: pilih dari daftar, atau ketik nama baru. */
export const DirektoratField: React.FC<{
  value: string;
  options: string[];
  inputClass: string;
  onChange: (value: string) => void;
}> = ({ value, options, inputClass, onChange }) => {
  const [custom, setCustom] = useState(false);
  return (
    <FormField label="Direktorat" htmlFor="ep-dir" required>
      {custom ? (
        <input
          id="ep-dir"
          className={inputClass}
          value={value}
          placeholder="Nama direktorat baru"
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <select id="ep-dir" className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        onClick={() => setCustom((v) => !v)}
        className="text-[11px] font-semibold text-blue-600 hover:underline"
      >
        {custom ? 'Pilih dari daftar' : 'Ketik direktorat lain'}
      </button>
    </FormField>
  );
};
