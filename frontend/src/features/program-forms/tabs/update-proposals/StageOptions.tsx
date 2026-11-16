import React from 'react';
import type { StageMaster } from '../../../../types/api';

/** Daftar <option> "Tahap N: nama" untuk dropdown tahap proposal. */
export const StageOptions: React.FC<{ stages: StageMaster[] }> = ({ stages }) => (
  <>
    {stages.map((s, i) => (
      <option key={s.id} value={s.id}>
        Tahap {i + 1}: {s.name}
      </option>
    ))}
  </>
);
