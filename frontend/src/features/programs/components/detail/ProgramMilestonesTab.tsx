// Tab Milestone di detail program (redesign-milestone.md D.3): setiap tahap program dan tahap proposal beserta
// progres milestone, jumlah to-do, dan tautan ke milestone di ruang kerja (bila pengguna boleh membukanya).
import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { api } from '../../../../lib/api';
import { EmptyState, ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { ProgressLine, dateLabel } from '../../../workspace/components/ui';
import type { MilestoneKind } from '../../../../types/workspace';

interface ProgramMilestoneRow {
  id: string;
  kind: MilestoneKind;
  title: string;
  deadline: string | null;
  progress: { source: 'TODO' | 'PROPOSAL'; percent: number };
  stage_done: boolean;
  is_late: boolean;
  days_late: number;
  todo: { total: number; done: number; unassigned: number };
}

const fetchProgramMilestones = async (programId: string): Promise<{ workspace_link: string | null; milestones: ProgramMilestoneRow[] }> =>
  (await api.get(`/programs/${programId}/milestones`)).data.data;

const Row: React.FC<{ m: ProgramMilestoneRow; link: string | null }> = ({ m, link }) => (
  <li className={`grid items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] ${m.is_late ? 'ring-red-200' : 'ring-slate-200/80'}`}>
    <span className="min-w-0">
      <span className="block text-sm font-semibold text-slate-800">{m.title}</span>
      <span className="text-xs text-slate-500">
        {m.deadline ? `Deadline ${dateLabel(m.deadline)}` : 'Tanpa deadline'}
        {m.stage_done && <span className="ml-2 font-semibold text-emerald-700">Tahap selesai</span>}
        {m.is_late && <span className="ml-2 font-semibold text-red-600">Terlambat {m.days_late} hari</span>}
      </span>
    </span>
    <span>
      <span className="flex justify-between text-xs text-slate-500"><span>{m.progress.source === 'PROPOSAL' ? 'Dari proposal' : 'Dari to-do'}</span><span className="font-semibold text-slate-800">{m.progress.percent}%</span></span>
      <span className="mt-1 block"><ProgressLine percent={m.progress.percent} tone={m.stage_done ? 'navy' : 'blue'} /></span>
    </span>
    <span className="text-xs text-slate-600">
      {m.todo.done}/{m.todo.total} to-do selesai
      {m.todo.unassigned > 0 && <span className="block font-semibold text-amber-700">{m.todo.unassigned} belum ada tim</span>}
    </span>
    {link ? (
      <Link to={link} className="flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline">Ruang kerja <ArrowRight className="h-4 w-4" /></Link>
    ) : <span />}
  </li>
);

export const ProgramMilestonesTab: React.FC<{ programId: string }> = ({ programId }) => {
  const query = useQuery({ queryKey: ['programs', 'milestones', programId], queryFn: () => fetchProgramMilestones(programId) });
  if (query.isLoading) return <LoadingState label="Memuat milestone..." />;
  if (query.isError || !query.data) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const { milestones, workspace_link: link } = query.data;
  if (!milestones.length) return <EmptyState label="Program ini belum punya milestone." />;
  const stages = milestones.filter((m) => m.kind === 'TAHAP_PROGRAM');
  const proposals = milestones.filter((m) => m.kind === 'TAHAP_PROPOSAL');
  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-500">
        Setiap tahap otomatis menjadi milestone di ruang kerja tim direktorat pemilik. Progres tahap program dihitung dari to-do;
        tahap proposal dari posisi proposal.
        {!link && ' Ruang kerja milestone ini hanya bisa dibuka oleh tim direktorat pemilik, Setditjen, dan admin.'}
      </p>
      <section>
        <h3 className="mb-3 text-base font-semibold text-[#0b2447]">Tahap program</h3>
        <ul className="space-y-2">{stages.map((m) => <Row key={m.id} m={m} link={link} />)}</ul>
      </section>
      <section>
        <h3 className="mb-3 text-base font-semibold text-[#0b2447]">Tahap proposal</h3>
        <ul className="space-y-2">{proposals.map((m) => <Row key={m.id} m={m} link={link} />)}</ul>
      </section>
    </div>
  );
};
