import React, { useEffect, useState } from 'react';

/**
 * Input tanggal yang baru mengirim perubahan saat fokus lepas / Enter,
 * supaya tidak ada request untuk setiap ketikan parsial.
 */
export const DateCommitInput: React.FC<{
  value: string | null;
  /** Kembalikan false untuk membatalkan (nilai input dikembalikan). */
  onCommit: (value: string) => boolean | void;
  disabled?: boolean;
  className?: string;
  title?: string;
}> = ({ value, onCommit, disabled, className = '', title }) => {
  const [local, setLocal] = useState(value ?? '');
  useEffect(() => setLocal(value ?? ''), [value]);

  const commit = () => {
    if (local === (value ?? '')) return;
    if (local && !/^\d{4}-\d{2}-\d{2}$/.test(local)) {
      setLocal(value ?? '');
      return;
    }
    if (onCommit(local) === false) setLocal(value ?? '');
  };

  return (
    <input
      type="date"
      value={local}
      disabled={disabled}
      title={title}
      onChange={(e) => setLocal(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        }
      }}
      className={className}
    />
  );
};
