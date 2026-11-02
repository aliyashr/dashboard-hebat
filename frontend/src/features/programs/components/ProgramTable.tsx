import React from 'react';
import { TableStateRow } from '../../../components/ui/TableStateRow';
import type { ProgramListItem } from '../../../types/api';
import { ProgramTableRow } from './ProgramTableRow';

const COLUMNS: { label: string; className?: string }[] = [
  { label: 'No', className: 'w-12 text-center' },
  { label: 'Nama Program' },
  { label: 'Direktorat' },
  { label: 'Sumber Dana' },
  { label: 'Total Anggaran', className: 'whitespace-nowrap' },
  { label: 'Status' },
  { label: 'Progress', className: 'w-28' },
  { label: 'Aksi', className: 'text-center' },
];

export const ProgramTable: React.FC<{
  programs: ProgramListItem[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  onOpen: (program: ProgramListItem) => void;
}> = ({ programs, isLoading, error, onRetry, onOpen }) => {
  const visiblePrograms = programs.slice(0, 20);
  const stateRow = (
    <TableStateRow
      colSpan={COLUMNS.length}
      isLoading={isLoading}
      error={error}
      onRetry={onRetry}
      isEmpty={visiblePrograms.length === 0}
      loadingLabel="Memuat daftar program..."
      emptyClassName="px-6 py-12 text-center text-slate-400"
      emptyContent="Tidak ada data program yang sesuai dengan filter pencarian."
    />
  );
  const showRows = !isLoading && !error && visiblePrograms.length > 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="max-h-[70vh] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-gradient-to-r from-[#17389a] via-[#1d48be] to-[#2557ce] text-white font-bold uppercase tracking-wider text-xs sm:text-sm">
            <tr>
              {COLUMNS.map((col) => (
                <th
                  key={col.label}
                  className={`px-4 py-3.5 text-white font-bold${col.className ? ` ${col.className}` : ''}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {showRows
              ? visiblePrograms.map((prog, index) => (
                  <ProgramTableRow
                    key={prog.id}
                    program={prog}
                    index={index}
                    onOpen={onOpen}
                  />
                ))
              : stateRow}
          </tbody>
        </table>
      </div>
    </div>
  );
};
