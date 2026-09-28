import React from 'react';
import { Pagination } from '../../../components/ui/Pagination';
import { TableStateRow } from '../../../components/ui/TableStateRow';
import type { ProposalListItem } from '../../../types/api';
import { ProposalTableRow } from './ProposalTableRow';

const COLUMNS: { label: string; className?: string }[] = [
  { label: 'No', className: 'w-12 text-center' },
  { label: 'Judul Proposal & Ringkasan', className: 'min-w-[280px]' },
  { label: 'Perguruan Tinggi', className: 'min-w-[170px]' },
  { label: 'Program', className: 'min-w-[150px]' },
  { label: 'Dana Disetujui', className: 'min-w-[130px]' },
  { label: 'Luaran', className: 'min-w-[130px]' },
  { label: 'Status', className: 'w-[220px] min-w-[220px]' },
  { label: 'Aksi', className: 'w-24 text-center' },
];

export const ProposalTable: React.FC<{
  proposals: ProposalListItem[];
  firstRowNumber: number;
  isLoading: boolean;
  isRefreshing: boolean;
  error: unknown;
  onRetry: () => void;
  onOpen: (proposal: ProposalListItem) => void;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}> = ({ proposals, firstRowNumber, isLoading, isRefreshing, error, onRetry, onOpen, page, totalPages, onPageChange }) => {
  const showRows = !isLoading && !error && proposals.length > 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1120px] text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-xs">
            <tr>
              {COLUMNS.map((col) => (
                <th key={col.label} className={`px-4 py-3.5${col.className ? ` ${col.className}` : ''}`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={`divide-y divide-slate-100 ${isRefreshing ? 'opacity-60' : ''}`}>
            {showRows ? (
              proposals.map((prop, idx) => (
                <ProposalTableRow key={prop.id} proposal={prop} rowNumber={firstRowNumber + idx} onOpen={onOpen} />
              ))
            ) : (
              <TableStateRow
                colSpan={COLUMNS.length}
                isLoading={isLoading}
                error={error}
                onRetry={onRetry}
                isEmpty={proposals.length === 0}
                loadingLabel="Memuat daftar proposal..."
                emptyClassName="px-6 py-12 text-center text-slate-400"
                emptyContent="Tidak ada data proposal yang sesuai dengan filter pencarian."
              />
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={totalPages} onChange={onPageChange} />
    </div>
  );
};
