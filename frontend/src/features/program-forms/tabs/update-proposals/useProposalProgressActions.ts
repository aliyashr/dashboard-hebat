import { useMutation } from '@tanstack/react-query';
import { useInvalidateDashboard } from '../../../../hooks/useInvalidateDashboard';
import { getErrorMessage } from '../../../../lib/api';
import { PENCAIRAN_LABELS } from '../../../../lib/format';
import { bulkUpdateProposalStage, updatePencairan, updateProposalStage } from '../../../../services/admin';
import type { StageMaster, StatusPencairan, TahapPencairan } from '../../../../types/api';
import type { Notify } from '../../shared';

export interface ProposalProgressCapabilities {
  /** PROPOSAL_STAGE_UPDATE untuk program terpilih (default true = perilaku lama UPDATER). */
  canMoveStage?: boolean;
  /** PENCAIRAN_UPDATE untuk program terpilih (default true). */
  canUpdatePencairan?: boolean;
}

/** Aksi pindah tahap (massal/individual) dan ubah status pencairan proposal. */
export function useProposalProgressActions(
  stages: StageMaster[],
  notify: Notify,
  capabilities: ProposalProgressCapabilities = {},
) {
  const invalidate = useInvalidateDashboard();
  const stageName = (id: number | '') => stages.find((s) => s.id === id)?.name ?? '';
  const onError = (err: unknown) => notify('error', getErrorMessage(err));
  const success = async (message: string) => {
    await invalidate();
    notify('success', message);
  };

  const bulk = useMutation({
    mutationFn: (vars: { ids: string[]; stageId: number }) => bulkUpdateProposalStage(vars.ids, vars.stageId),
    onSuccess: (_d, { ids, stageId }) =>
      success(`${ids.length} proposal dipindahkan ke tahap "${stageName(stageId)}".`),
    onError,
  });

  const single = useMutation({
    mutationFn: (vars: { proposalId: string; stageId: number }) => updateProposalStage(vars.proposalId, vars.stageId),
    onSuccess: (_d, { stageId }) => success(`Tahap proposal diperbarui menjadi "${stageName(stageId)}".`),
    onError,
  });

  const pencairan = useMutation({
    mutationFn: (vars: { proposalId: string; tahap: TahapPencairan; status: StatusPencairan }) =>
      updatePencairan(vars.proposalId, vars.tahap, vars.status),
    onSuccess: (_d, { tahap, status }) =>
      success(`Pencairan ${tahap === 'TAHAP_1' ? 'Tahap I' : 'Tahap II'}: ${PENCAIRAN_LABELS[status]}.`),
    onError,
  });

  return {
    canMoveStage: capabilities.canMoveStage ?? true,
    canUpdatePencairan: capabilities.canUpdatePencairan ?? true,
    busy: bulk.isPending || single.isPending || pencairan.isPending,
    isBulkSaving: bulk.isPending,
    moveMany: (ids: string[], stageId: number, onDone: () => void) =>
      bulk.mutate({ ids, stageId }, { onSuccess: () => onDone() }),
    moveOne: (proposalId: string, stageId: number) => single.mutate({ proposalId, stageId }),
    setPencairan: (proposalId: string, tahap: TahapPencairan, status: StatusPencairan) =>
      pencairan.mutate({ proposalId, tahap, status }),
  };
}

export type ProposalProgressActions = ReturnType<typeof useProposalProgressActions>;
