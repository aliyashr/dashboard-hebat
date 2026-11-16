import React from 'react';
import { useAccess } from '../../../hooks/useAccess';
import type { StageMaster } from '../../../types/api';
import { StageOptions } from '../tabs/update-proposals/StageOptions';

export interface ProposalStageFormProps {
  proposalId: string;
  direktorat: string;
  stageId: number | null;
  stages: StageMaster[];
  disabled?: boolean;
  onChange: (proposalId: string, stageId: number) => void;
}

/** Kontrol satu proposal, tanpa ketergantungan halaman/tab admin. */
export const ProposalStageForm: React.FC<ProposalStageFormProps> = ({
  proposalId, direktorat, stageId, stages, disabled, onChange,
}) => {
  const { can } = useAccess();
  if (!can('proposal_stage_update', direktorat)) {
    return <span>{stages.find((stage) => stage.id === stageId)?.name ?? '-'}</span>;
  }
  return (
    <select
      aria-label="Tahap proposal"
      value={stageId ?? ''}
      disabled={disabled}
      onChange={(event) => onChange(proposalId, Number(event.target.value))}
      className="w-full bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      {!stageId && <option value="">-</option>}
      <StageOptions stages={stages} />
    </select>
  );
};
