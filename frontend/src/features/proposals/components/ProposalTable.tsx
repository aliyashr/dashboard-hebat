import React from 'react';
import { Pagination } from '../../../components/ui/Pagination';
import { TableStateRow } from '../../../components/ui/TableStateRow';
import type { ProposalListItem } from '../../../types/api';
import { ProposalTableRow } from './ProposalTableRow';

const COLUMNS: { label: string; className?: string }[] = [
  { label: 'No', className: 'w-[4%] text-center' },
  { label: 'Judul Proposal & Ringkasan', className: 'w-[31%]' },
  { label: 'Perguruan Tinggi', className: 'w-[12%]' },
  { label: 'Program', className: 'w-[14%]' },
  { label: 'Dana Disetujui', className: 'w-[9%]' },
  { label: 'Luaran', className: 'w-[10%]' },
  { label: 'Status', className: 'w-[13%]' },
  { label: 'Aksi', className: 'w-[7%] text-center' },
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
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[900px] table-fixed text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-sm">
            <tr>
              {COLUMNS.map((col) => (
                <th key={col.label} className={`break-words px-2 py-3 leading-tight${col.className ? ` ${col.className}` : ''}`}>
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
