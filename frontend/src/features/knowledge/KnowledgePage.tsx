import React, { useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ActiveFilterChips, type ActiveFilterChip } from '../../components/ui/ActiveFilterChips';
import { useActivities, useMapDistribution, useTopics, useTopInstitutions } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import { OUTPUT_LABELS } from '../../lib/format';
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

  const activeFilters: ActiveFilterChip[] = [
    ...(searchQuery.trim() ? [{ key: 'search', label: `Cari: ${searchQuery.trim()}` }] : []),
    ...(selectedTag ? [{ key: 'topic', label: selectedTag }] : []),
    ...(selectedUniversity ? [{ key: 'institution', label: selectedUniversity }] : []),
    ...(selectedOutput !== 'ALL'
      ? [{ key: 'output', label: OUTPUT_LABELS[selectedOutput as keyof typeof OUTPUT_LABELS] ?? selectedOutput }]
      : []),
  ];

  const removeFilter = (key: string) => {
    if (key === 'search') setSearchQuery('');
    if (key === 'topic') setSelectedTag(null);
    if (key === 'institution') setSelectedUniversity(null);
    if (key === 'output') setSelectedOutput('ALL');
  };

  return (
    <DashboardLayout>
      <div className="font-scale-up space-y-6">
        {/* 1. Peta & peringkat institusi */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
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

        {/* 3. Kartu riset (Soft Blue Container) */}
        <section className="knowledge-directory rounded-3xl border border-blue-100 bg-[#eff6ff] p-5 sm:p-7 shadow-2xs">
          <ResearchFilters
            search={searchQuery}
            onSearchChange={setSearchQuery}
            output={selectedOutput}
            onOutputChange={setSelectedOutput}
            total={activitiesQuery.data?.meta.total_data ?? 0}
          />
          <div className="mb-5">
            <ActiveFilterChips
              filters={activeFilters}
              onRemove={removeFilter}
              onClearAll={() => {
                setSearchQuery('');
                setSelectedTag(null);
                setSelectedUniversity(null);
                setSelectedOutput('ALL');
              }}
            />
          </div>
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
      </div>

      {selectedResearch && (
        <div className="font-scale-up">
          <ResearchDetailModal research={selectedResearch} onClose={() => setSelectedResearch(null)} />
        </div>
      )}
    </DashboardLayout>
  );
};
