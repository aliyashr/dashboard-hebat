import React from 'react';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { KnowledgeActivity } from '../../../types/api';
import { ResearchCard } from './ResearchCard';

const StateBox: React.FC<{
  className?: string;
  children: React.ReactNode;
  transparent?: boolean;
}> = ({ className = '', children, transparent = false }) => (
  <div className={`col-span-full rounded-2xl ${transparent ? '' : 'border border-slate-200 bg-white'} ${className}`.replace(/\s+/g, ' ')}>{children}</div>
);

/** Grid kartu riset + tombol "Tampilkan lebih banyak". */
export const ResearchGrid: React.FC<{
  researches: KnowledgeActivity[];
  total: number;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  onRetry: () => void;
  onOpen: (research: KnowledgeActivity) => void;
  onLoadMore: () => void;
}> = ({ researches, total, isLoading, isFetching, error, onRetry, onOpen, onLoadMore }) => {
  let content: React.ReactNode;
  if (isLoading) {
    content = (
      <StateBox>
        <LoadingState label="Memuat daftar riset..." />
      </StateBox>
    );
  } else if (error) {
    content = (
      <StateBox transparent>
        <ErrorState error={error} onRetry={onRetry} className="py-4" />
      </StateBox>
    );
  } else if (researches.length === 0) {
    content = (
      <StateBox className="p-12 text-center text-slate-400">Tidak ada penelitian yang sesuai dengan kriteria filter.</StateBox>
    );
  } else {
    content = researches.map((r) => <ResearchCard key={r.id} research={r} onOpen={() => onOpen(r)} />);
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{content}</div>

      {researches.length > 0 && researches.length < total && (
        <div className="mt-6 flex justify-center">
          <button
            onClick={onLoadMore}
            disabled={isFetching}
            className="px-5 py-2 rounded-xl bg-white border border-slate-300 text-[#174699] text-sm sm:text-base font-bold shadow-sm hover:bg-[#102f78] hover:text-white disabled:opacity-50"
          >
            {isFetching ? 'Memuat...' : `Tampilkan lebih banyak (${researches.length} dari ${total})`}
          </button>
        </div>
      )}
    </>
  );
};
