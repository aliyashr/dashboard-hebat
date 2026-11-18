import React from 'react';

/**
 * Gaya isian bersama form program (Tambah program, Edit detail program), disamakan dengan form
 * "Tambah tugas" Kerja Tim & rencana kerja program: label biasa, isian bersudut membulat bergaris biru muda.
 */
export const FIELD_LABEL = 'block text-sm font-medium text-slate-700';
export const FIELD_INPUT =
  'mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500';

/** Label + isian + petunjuk opsional. `htmlFor` wajib agar label terhubung ke isiannya. */
export const Field: React.FC<{
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ label, htmlFor, required, hint, className, children }) => (
  <div className={className}>
    <label htmlFor={htmlFor} className={FIELD_LABEL}>
      {label}
      {required && <span className="text-rose-500"> *</span>}
    </label>
    {children}
    {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </div>
);
