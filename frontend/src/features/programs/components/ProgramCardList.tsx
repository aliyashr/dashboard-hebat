import React from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { ProgramListItem } from '../../../types/api';
import { ProgramCard } from './ProgramCard';
import { CardScrollArea } from './listCard';

/** Daftar program dalam bentuk kartu (satu kartu per program), digulir di dalam kotak. */
export const ProgramCardList: React.FC<{
  programs: ProgramListItem[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  onOpen: (program: ProgramListItem) => void;
  onPreview?: (program: ProgramListItem) => void;
}> = ({ programs, isLoading, error, onRetry, onOpen, onPreview }) => {
  if (isLoading) return <LoadingState label="Memuat daftar program..." className="rounded-[24px] bg-white" />;
  if (error) return <ErrorState error={error} onRetry={onRetry} className="rounded-[24px] bg-white" />;
  if (programs.length === 0) {
    return <EmptyState label="Tidak ada data program yang sesuai dengan filter pencarian." className="rounded-[24px] bg-white" />;
  }

  return (
    <CardScrollArea>
      {programs.map((prog) => (
        <ProgramCard key={prog.id} program={prog} onOpen={onOpen} onPreview={onPreview} />
      ))}
    </CardScrollArea>
  );
};
