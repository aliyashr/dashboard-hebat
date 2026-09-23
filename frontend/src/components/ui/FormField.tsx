import React from 'react';

/** Label + isian formulir dengan penanda wajib (*) opsional. */
export const FormField: React.FC<{
  label: string;
  htmlFor?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ label, htmlFor, required, className, children }) => (
  <div className={className ? `space-y-1.5 ${className}` : 'space-y-1.5'}>
    <label htmlFor={htmlFor} className="text-xs font-bold text-slate-700">
      {required ? (
        <>
          {label} <span className="text-red-500">*</span>
        </>
      ) : (
        label
      )}
    </label>
    {children}
  </div>
);
