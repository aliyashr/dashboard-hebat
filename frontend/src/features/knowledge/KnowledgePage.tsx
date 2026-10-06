import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useActivities, useMapDistribution, useTopics, useTopInstitutions } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import type { KnowledgeActivity } from '../../types/api';
import { InstitutionMapCard } from './components/InstitutionMapCard';
import { ResearchDetailModal } from './components/ResearchDetailModal';
import { ResearchFilters } from './components/ResearchFilters';
import { ResearchGrid } from './components/ResearchGrid';
import { TopicChips } from './components/TopicChips';
import { TopInstitutionsCard } from './components/TopInstitutionsCard';

const PAGE_SIZE = 12;

export const KnowledgePage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedOutput, setSelectedOutput] = useState('ALL');
  const [selectedUniversity, setSelectedUniversity] = useState<string | null>(null);
  const [selectedResearch, setSelectedResearch] = useState<KnowledgeActivity | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const debouncedSearch = useDebounce(searchQuery.trim());

  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [debouncedSearch, selectedTag, selectedOutput, selectedUniversity]);

  // Filter dasar (tanpa institusi) untuk peta & peringkat, supaya semua pin tetap terlihat.
  const baseFilters = { search: debouncedSearch, topik: selectedTag ?? undefined, output: selectedOutput };
  const institusi = selectedUniversity ?? undefined;

  const mapQuery = useMapDistribution(baseFilters);
  const topQuery = useTopInstitutions(baseFilters);
  const topicsQuery = useTopics({ search: debouncedSearch, output: selectedOutput, institusi });
  const activitiesQuery = useActivities({ ...baseFilters, institusi, page: 1, limit });

  return (
    <DashboardLayout>
      <div className="font-scale-up">
      <div className="mb-6">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">Peta & Knowledge Base Penelitian Strategis</h1>
        <p className="text-xs text-slate-500 mt-1">
          Sebaran Institusi Perguruan Tinggi, Pemetaan Topik Riset, dan Direktori Luaran Inovasi
        </p>
      </div>

      {/* 1. Peta & peringkat institusi */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <InstitutionMapCard
          points={mapQuery.data ?? []}
          isError={mapQuery.isError}
          selected={selectedUniversity}
          onSelect={setSelectedUniversity}
        />
        <TopInstitutionsCard
          institutions={topQuery.data ?? []}
          isLoading={topQuery.isLoading}
          isSuccess={topQuery.isSuccess}
          error={topQuery.error}
          onRetry={() => topQuery.refetch()}
          selected={selectedUniversity}
          onSelect={setSelectedUniversity}
        />
      </div>

      {/* 2. Topik penelitian */}
      <TopicChips topics={topicsQuery.data} selected={selectedTag} onSelect={setSelectedTag} />
      </div>

      {/* 3. Kartu riset */}
      <section className="knowledge-directory rounded-3xl border border-slate-200 bg-slate-200/60 p-4 sm:p-6">
        <ResearchFilters
          search={searchQuery}
          onSearchChange={setSearchQuery}
          output={selectedOutput}
          onOutputChange={setSelectedOutput}
          total={activitiesQuery.data?.meta.total_data ?? 0}
        />
        <ResearchGrid
          researches={activitiesQuery.data?.data ?? []}
          total={activitiesQuery.data?.meta.total_data ?? 0}
          isLoading={activitiesQuery.isLoading}
          isFetching={activitiesQuery.isFetching}
          error={activitiesQuery.error}
          onRetry={() => activitiesQuery.refetch()}
          onOpen={setSelectedResearch}
          onLoadMore={() => setLimit((l) => l + PAGE_SIZE)}
        />
      </section>

      {selectedResearch && (
        <div className="font-scale-up">
          <ResearchDetailModal research={selectedResearch} onClose={() => setSelectedResearch(null)} />
        </div>
      )}
    </DashboardLayout>
  );
};
