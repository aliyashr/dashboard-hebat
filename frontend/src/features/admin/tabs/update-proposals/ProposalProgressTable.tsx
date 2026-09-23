import React from 'react';
import { TableStateRow } from '../../../../components/ui/TableStateRow';
import type { ProposalListItem, StageMaster } from '../../../../types/api';
import { ProposalProgressRow } from './ProposalProgressRow';
import type { ProposalProgressActions } from './useProposalProgressActions';

const HEADERS: { label: string; className?: string }[] = [
  { label: 'Judul Proposal' },
  { label: 'Peneliti & PT' },
  { label: 'Dana' },
  { label: 'Tahap Saat Ini', className: 'min-w-[180px]' },
  { label: 'Pencairan Tahap I (70%)', className: 'min-w-[150px]' },
  { label: 'Pencairan Tahap II (30%)', className: 'min-w-[150px]' },
];

export const ProposalProgressTable: React.FC<{
  proposals: ProposalListItem[];
  total: number;
  stages: StageMaster[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  selectedIds: string[];
  allSelected: boolean;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  actions: ProposalProgressActions;
}> = ({ proposals, total, stages, isLoading, error, onRetry, selectedIds, allSelected, onToggleAll, onToggleOne, actions }) => {
  const showRows = !isLoading && !error && proposals.length > 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
            <tr>
              <th className="p-3 w-10 text-center">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleAll}
                  aria-label="Pilih semua proposal"
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
              </th>
              {HEADERS.map((h) => (
                <th key={h.label} className={`p-3${h.className ? ` ${h.className}` : ''}`}>
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={`divide-y divide-slate-100 ${actions.busy ? 'opacity-70' : ''}`}>
            {showRows ? (
              proposals.map((prop) => (
                <ProposalProgressRow
                  key={prop.id}
                  proposal={prop}
                  stages={stages}
                  isSelected={selectedIds.includes(prop.id)}
                  onToggle={() => onToggleOne(prop.id)}
                  actions={actions}
                />
              ))
            ) : (
              <TableStateRow
                colSpan={HEADERS.length + 1}
                isLoading={isLoading}
                error={error}
                onRetry={onRetry}
                isEmpty={proposals.length === 0}
                loadingLabel="Memuat proposal..."
                emptyClassName="p-8 text-center text-slate-400"
                emptyContent={
                  <>
                    Belum ada proposal di program ini. Gunakan tab <strong>Upload Proposal (Excel)</strong> untuk menambahkan.
                  </>
                }
              />
            )}
          </tbody>
        </table>
      </div>
      {total > proposals.length && (
        <p className="px-4 py-2 text-[11px] text-slate-400 border-t border-slate-100">
          Menampilkan {proposals.length} dari {total} proposal.
        </p>
      )}
    </div>
  );
};
