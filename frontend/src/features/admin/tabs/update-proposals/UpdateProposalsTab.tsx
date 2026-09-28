import React, { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { usePrograms, useProposals, useStageMasters } from '../../../../hooks/queries';
import { type Notify, ProgramSelect } from '../../shared';
import { BulkActionBar } from './BulkActionBar';
import { ProposalProgressTable } from './ProposalProgressTable';
import { useProposalProgressActions } from './useProposalProgressActions';

/** Tab 4: pindah tahap proposal (massal/individual) dan status pencairan dana. */
export const UpdateProposalsTab: React.FC<{ notify: Notify }> = ({ notify }) => {
  const programsQuery = usePrograms();
  const programs = programsQuery.data ?? [];
  const stagesQuery = useStageMasters('PROPOSAL');
  const proposalStages = stagesQuery.data ?? [];
  const actions = useProposalProgressActions(proposalStages, notify);

  const [programId, setProgramId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStageId, setBulkStageId] = useState<number | ''>('');

  useEffect(() => {
    if (!programId && programs.length) setProgramId(programs[0].id);
  }, [programs, programId]);
  useEffect(() => {
    if (bulkStageId === '' && proposalStages.length) setBulkStageId(proposalStages[0].id);
  }, [proposalStages, bulkStageId]);

  const proposalsQuery = useProposals({ program_id: programId, limit: 100 }, { enabled: !!programId });
  const proposals = proposalsQuery.data?.data ?? [];

  const allSelected = proposals.length > 0 && selectedIds.length === proposals.length;
  const toggleAll = () => setSelectedIds(allSelected ? [] : proposals.map((p) => p.id));
  const toggleOne = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  if (programsQuery.isLoading || stagesQuery.isLoading) return <LoadingState />;
  if (programsQuery.isError) return <ErrorState error={programsQuery.error} onRetry={() => programsQuery.refetch()} />;
  if (stagesQuery.isError) return <ErrorState error={stagesQuery.error} onRetry={() => stagesQuery.refetch()} />;

  return (
    <div className="w-full max-w-none space-y-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-600" />
            Update Massal & Individual Progres Proposal ({proposalStages.length} Tahapan)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih program, centang proposal, lalu pindahkan tahap atau ubah status pencairan dana.
          </p>
        </div>
        <ProgramSelect
          programs={programs}
          value={programId}
          showProposalCount
          onChange={(id) => {
            setProgramId(id);
            setSelectedIds([]);
          }}
        />
      </div>

      <BulkActionBar
        selectedCount={selectedIds.length}
        allSelected={allSelected}
        hasProposals={proposals.length > 0}
        onToggleAll={toggleAll}
        stages={proposalStages}
        stageId={bulkStageId}
        onStageChange={setBulkStageId}
        busy={actions.busy}
        saving={actions.isBulkSaving}
        onApply={() => actions.moveMany(selectedIds, Number(bulkStageId), () => setSelectedIds([]))}
      />

      <ProposalProgressTable
        proposals={proposals}
        total={proposalsQuery.data?.meta.total_data ?? 0}
        stages={proposalStages}
        isLoading={proposalsQuery.isLoading}
        error={proposalsQuery.error}
        onRetry={() => proposalsQuery.refetch()}
        selectedIds={selectedIds}
        allSelected={allSelected}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        actions={actions}
      />
    </div>
  );
};
