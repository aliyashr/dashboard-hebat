import React from 'react';
import { formatRupiah } from '../../../../lib/format';
import type { ProposalListItem, StageMaster, TahapPencairan } from '../../../../types/api';
import { PencairanSelect } from './PencairanSelect';
import { ProposalStageForm } from '../../components/ProposalStageForm';
import type { ProposalProgressActions } from './useProposalProgressActions';

const TAHAP_PENCAIRAN: TahapPencairan[] = ['TAHAP_1', 'TAHAP_2'];

export const ProposalProgressRow: React.FC<{
  proposal: ProposalListItem;
  stages: StageMaster[];
  isSelected: boolean;
  onToggle: () => void;
  actions: ProposalProgressActions;
}> = ({ proposal: prop, stages, isSelected, onToggle, actions }) => (
  <tr data-proposal-id={prop.id} className={`transition ${isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'}`}>
    <td className="p-3 text-center">
      <input
        type="checkbox"
        checked={isSelected}
        onChange={onToggle}
        aria-label={`Pilih ${prop.judul_proposal}`}
        className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
      />
    </td>
    <td className="p-3 font-normal text-slate-900 max-w-xs">{prop.judul_proposal}</td>
    <td className="p-3 text-slate-700">
      <div className="font-semibold">{prop.peneliti_ketua}</div>
      <div className="text-[11px] text-slate-500">{prop.perguruan_tinggi}</div>
    </td>
    <td className="p-3 font-bold text-slate-800 whitespace-nowrap">{formatRupiah(prop.dana_disetujui)}</td>
    <td className="p-3">
      <ProposalStageForm
        proposalId={prop.id}
        direktorat={prop.direktorat}
        stageId={prop.tahap?.id ?? null}
        stages={stages}
        disabled={actions.busy || !actions.canMoveStage}
        onChange={actions.moveOne}
      />
    </td>
    {TAHAP_PENCAIRAN.map((tahap) => (
      <td key={tahap} className="p-3">
        <PencairanSelect
          proposal={prop}
          tahap={tahap}
          disabled={actions.busy || !actions.canUpdatePencairan}
          onChange={(status) => actions.setPencairan(prop.id, tahap, status)}
        />
      </td>
    ))}
  </tr>
);
