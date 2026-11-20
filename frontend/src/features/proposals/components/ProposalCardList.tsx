import React, { useLayoutEffect, useRef } from 'react';
import { Pagination } from '../../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { ProposalListItem } from '../../../types/api';
import { CardScrollArea } from '../../programs/components/listCard';
import { ProposalCard } from './ProposalCard';

/** Daftar proposal dalam bentuk kartu (desain sama dengan daftar program), digulir + paginasi. */
export const ProposalCardList: React.FC<{
  proposals: ProposalListItem[];
  stageOrders: number[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: unknown;
  onRetry: () => void;
  onOpen: (proposal: ProposalListItem) => void;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}> = ({ proposals, stageOrders, isLoading, isRefreshing, error, onRetry, onOpen, page, totalPages, onPageChange }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [page]);

  if (isLoading) return <LoadingState label="Memuat daftar proposal..." className="rounded-[24px] bg-white" />;
  if (error) return <ErrorState error={error} onRetry={onRetry} className="rounded-[24px] bg-white" />;
  if (proposals.length === 0) {
    return <EmptyState label="Tidak ada data proposal yang sesuai dengan filter pencarian." className="rounded-[24px] bg-white" />;
  }

  return (
    <div>
      <CardScrollArea ref={scrollRef} className={isRefreshing ? 'opacity-60' : ''}>
        {proposals.map((prop) => (
          <ProposalCard key={prop.id} proposal={prop} stageOrders={stageOrders} onOpen={onOpen} />
        ))}
      </CardScrollArea>
      {totalPages > 1 && (
        <div className="mt-4 overflow-hidden rounded-[24px] bg-white">
          <Pagination page={page} totalPages={totalPages} onChange={onPageChange} />
        </div>
      )}
    </div>
  );
};
