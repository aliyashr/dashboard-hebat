// Halaman tim = satu halaman tanpa tab (redesign-milestone.md D.2): header + progres, milestone program per
// program, milestone custom, to-do belum ada tim, timeline minggu/bulan, tautan kerja, filter periode dan PIC.
import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { getErrorMessage } from '../../lib/api';
import { useAccess } from '../../hooks/useAccess';
import {
  useArchiveLink,
  useArchiveLinkGroup,
  useArchiveMilestone,
  useAssignTask,
  useCompleteStage,
  useCreateLink,
  useCreateLinkGroup,
  useCreateMilestone,
  useCreateMilestoneTask,
  useLinks,
  useMainUnitTeams,
  useReviseStageDeadline,
  useTeamBoard,
  useUpdateLink,
  useUpdateLinkGroup,
  useUpdateMilestone,
  useUpdateTaskWithSync,
} from '../../hooks/queries/workspace';
import type { BoardMilestone, BoardProgramGroup, StageCompletionOffer, Task, WorkTaskStatus } from '../../types/workspace';
import { LinkPanel } from './components/LinkPanel';
import { MilestoneCard, type NewTaskValues } from './components/MilestoneCard';
import { UnassignedTasks } from './components/UnassignedTasks';
import { BoardTimeline, type TimelineItem } from './components/BoardTimeline';
import { CustomMilestoneDialog, ReviseDeadlineDialog } from './components/BoardDialogs';
import { TaskDrawer } from './components/TaskDrawer';
import { ProgressLine, Segmented, SoftDialog, SoftPanel, softInput } from './components/ui';
import { ProposalProgressForm } from '../program-forms';

type Period = 'week' | 'month' | 'all';

/** Rentang periode (Senin sampai Minggu / bulan berjalan) dari tanggal server (Asia/Jakarta). */
function periodRange(today: string, period: Period) {
  if (period === 'all') return null;
  const d = new Date(`${today}T12:00:00`);
  const fmt = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  if (period === 'month') return { start: fmt(new Date(d.getFullYear(), d.getMonth(), 1, 12)), end: fmt(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)) };
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { start: fmt(monday), end: fmt(sunday) };
}

export const TeamWorkspacePage: React.FC = () => {
  const { unitId = '' } = useParams<{ unitId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { access } = useAccess();
  const boardQuery = useTeamBoard(unitId);
  const board = boardQuery.data;
  const linksQuery = useLinks(unitId);
  const teamsQuery = useMainUnitTeams(board?.unit.main_unit?.id);

  const [period, setPeriod] = useState<Period>('all');
  const [picId, setPicId] = useState('');
  const [openPrograms, setOpenPrograms] = useState<Record<string, boolean>>({});
  const [showDone, setShowDone] = useState<Record<string, boolean>>({});
  const [timelineMode, setTimelineMode] = useState<'week' | 'month'>('week');
  const [timelineAnchor, setTimelineAnchor] = useState<string | null>(null);
  const [milestoneDialog, setMilestoneDialog] = useState<BoardMilestone | 'new' | null>(null);
  const [reviseTarget, setReviseTarget] = useState<BoardMilestone | null>(null);
  const [offer, setOffer] = useState<StageCompletionOffer | null>(null);
  /** Tombol cepat milestone tahap proposal: form update tahap proposal / pencairan yang sudah ada. */
  const [proposalForm, setProposalForm] = useState<{ milestone: BoardMilestone; mode: 'stage' | 'pencairan' } | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const selectedTaskId = searchParams.get('task');

  const updateTask = useUpdateTaskWithSync();
  const createTask = useCreateMilestoneTask();
  const assign = useAssignTask();
  const completeStage = useCompleteStage();
  const revise = useReviseStageDeadline();
  const createMilestone = useCreateMilestone();
  const updateMilestone = useUpdateMilestone();
  const archiveMilestone = useArchiveMilestone();
  const createLinkGroup = useCreateLinkGroup();
  const updateLinkGroup = useUpdateLinkGroup();
  const archiveLinkGroup = useArchiveLinkGroup();
  const createLink = useCreateLink();
  const updateLink = useUpdateLink();
  const archiveLink = useArchiveLink();
  const busy = updateTask.isPending || createTask.isPending || assign.isPending || completeStage.isPending;

  const notify = (text: string, error = false) => setMessage({ text, error });
  const attempt = async (action: () => Promise<unknown>, success: string) => {
    try { await action(); notify(success); return true; } catch (error) { notify(getErrorMessage(error), true); return false; }
  };
  const selectTask = (id?: string) => {
    const params = new URLSearchParams(searchParams);
    if (id) params.set('task', id); else params.delete('task');
    setSearchParams(params);
  };

  const onTaskStatus = (task: Task, status: WorkTaskStatus) => updateTask.mutate({ taskId: task.id, patch: { status } }, {
    onSuccess: (result) => {
      if (result.stage_started) notify('Tahap program dimulai karena to-do mulai dikerjakan.');
      if (result.stage_completion_offer) setOffer(result.stage_completion_offer);
    },
    onError: (error) => notify(getErrorMessage(error), true),
  });
  const onCreateTask = (milestone: BoardMilestone, values: NewTaskValues) => attempt(async () => {
    const created = await createTask.mutateAsync({ milestoneId: milestone.id, input: { ...values, unitId } });
    if (created.warnings.length) notify(`To-do dibuat. ${created.warnings.join(' ')}`);
  }, 'To-do berhasil dibuat.');
  const onCompleteStage = (milestoneId: string) => attempt(() => completeStage.mutateAsync(milestoneId), 'Tahap program ditandai selesai.');

  // Filter periode dan PIC (di klien, data board sudah lengkap).
  const filtered = useMemo(() => {
    if (!board) return null;
    const range = periodRange(board.today, period);
    const inRange = (date: string | null) => !range || (!!date && date >= range.start && date <= range.end);
    const taskMatches = (t: Task) => (!picId || t.pic?.id === picId || t.supporters.some((s) => s.id === picId)) && (inRange(t.due_date) || t.is_late);
    const milestoneFilter = (m: BoardMilestone): BoardMilestone | null => {
      const tasks = m.tasks.filter(taskMatches);
      const unfiltered = !range && !picId;
      if (unfiltered || tasks.length || (!picId && (inRange(m.deadline) || m.is_late))) return { ...m, tasks: unfiltered ? m.tasks : tasks };
      return null;
    };
    const groups: BoardProgramGroup[] = board.program_groups
      .map((g) => ({ ...g, milestones: g.milestones.map(milestoneFilter).filter((m): m is BoardMilestone => !!m) }))
      .filter((g) => g.milestones.length > 0);
    return {
      groups,
      custom: board.custom_milestones.map(milestoneFilter).filter((m): m is BoardMilestone => !!m),
      unassigned: board.unassigned_tasks.filter((t) => inRange(t.due_date) || t.is_late),
    };
  }, [board, period, picId]);

  const timelineItems = useMemo<TimelineItem[]>(() => {
    if (!board) return [];
    const milestones = [...board.program_groups.flatMap((g) => g.milestones), ...board.custom_milestones];
    return [
      ...milestones.filter((m) => m.deadline).map((m) => ({ type: 'MILESTONE' as const, id: m.id, title: m.title, date: m.deadline as string, done: m.stage_done || m.progress.percent >= 100, late: m.is_late })),
      ...milestones.flatMap((m) => m.tasks).filter((t) => t.own_team !== false && t.due_date && (!picId || t.pic?.id === picId))
        .map((t) => ({ type: 'TASK' as const, id: t.id, title: t.title, date: t.due_date as string, done: t.status === 'SELESAI', late: t.is_late })),
    ];
  }, [board, picId]);

  if (boardQuery.isLoading) return <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Memuat tim...' }}><LoadingState /></AppShell>;
  if (boardQuery.isError || !board || !filtered) return (
    <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Tim tidak ditemukan' }}>
      <ErrorState error={boardQuery.error ?? new Error('Unit tidak ditemukan.')} onRetry={() => void boardQuery.refetch()} />
      <Link to="/ruang-kerja" className="text-sm font-semibold text-blue-700 hover:underline">Kembali ke Ruang Kerja</Link>
    </AppShell>
  );

  const { unit } = board;
  const main = unit.main_unit;
  const readOnly = !board.can.edit;
  const otherTeams = (teamsQuery.data?.teams ?? []).map((t) => ({ id: t.id, name: t.name }));
  const milestoneCard = (m: BoardMilestone) => (
    <MilestoneCard
      key={m.id}
      milestone={m}
      defaultOpen={m.kind === 'CUSTOM' || !!m.stage_completion_offer}
      canCreateTask={board.can.create_task && (m.kind === 'CUSTOM' || !m.stage_done)}
      picOptions={board.pic_options}
      busy={busy}
      onOpenTask={selectTask}
      onTaskStatus={onTaskStatus}
      onCreateTask={onCreateTask}
      onCompleteStage={(x) => void onCompleteStage(x.id)}
      onReviseDeadline={setReviseTarget}
      onEditCustom={m.kind === 'CUSTOM' ? setMilestoneDialog : undefined}
      onUpdateProposal={(x) => setProposalForm({ milestone: x, mode: 'stage' })}
      onUpdatePencairan={(x) => setProposalForm({ milestone: x, mode: 'pencairan' })}
    />
  );

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja', ...(main ? [main.name] : []), unit.name],
        title: unit.name,
        description: (
          <>
            {readOnly && <span className="mr-2 inline-flex rounded-full bg-amber-100 px-3 py-0.5 align-middle text-sm font-semibold text-amber-800">Hanya lihat</span>}
            {main && <Link to={`/ruang-kerja/unit/${main.id}`} className="font-semibold text-blue-700 hover:underline">{main.name}</Link>}
            {' · '}{unit.member_count} anggota
            {unit.coordinators.length > 0 && <> · Koordinator {unit.coordinators.map((p) => p.name).join(', ')}</>}
          </>
        ),
      }}
    >
      {message && (
        <div role={message.error ? 'alert' : 'status'} className={`mb-6 flex items-center justify-between gap-3 rounded-2xl px-5 py-3.5 text-[15px] ${message.error ? 'bg-rose-50 text-rose-900' : 'bg-emerald-50 text-emerald-900'}`}>
          {message.text}<button type="button" onClick={() => setMessage(null)} aria-label="Tutup notifikasi" className="text-lg leading-none">×</button>
        </div>
      )}
      {offer && (
        <div role="dialog" aria-label="Konfirmasi tahap selesai" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-5 py-4 text-emerald-900 ring-1 ring-emerald-200">
          <span>To-do terakhir selesai. Tandai tahap <strong>{offer.stage_name}</strong> selesai?</span>
          <span className="flex gap-2">
            <Button size="sm" isLoading={completeStage.isPending} onClick={async () => { if (await onCompleteStage(offer.milestone_id)) setOffer(null); }}>Ya, tandai selesai</Button>
            <Button size="sm" variant="outline" onClick={() => setOffer(null)}>Nanti</Button>
          </span>
        </div>
      )}

      <div className="space-y-6">
        {/* a. Progres tim + filter */}
        <section className="flex flex-wrap items-center gap-6 rounded-[32px] bg-white p-5 shadow-[0_12px_36px_-22px_rgba(30,90,230,0.35)] sm:p-7">
          <div className="min-w-[220px] flex-1">
            <p className="text-sm text-slate-500">Progres tim</p>
            <p className="mt-1 text-3xl font-semibold text-[#0b2447]">{board.progress.percent}%</p>
            <div className="mt-2 max-w-sm"><ProgressLine percent={board.progress.percent} /></div>
            <p className="mt-2 text-sm text-slate-500">
              {board.progress.done} dari {board.progress.total} to-do selesai
              {board.progress.late > 0 && <> · <span className="font-semibold text-red-600">{board.progress.late} terlambat</span></>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Segmented label="Periode" value={period} onChange={setPeriod} options={[{ value: 'week', label: 'Minggu ini' }, { value: 'month', label: 'Bulan ini' }, { value: 'all', label: 'Semua' }]} />
            <select aria-label="Filter PIC" value={picId} onChange={(e) => setPicId(e.target.value)} className={`${softInput} w-auto`}>
              <option value="">Semua PIC</option>
              {access?.user.id && board.pic_options.some((p) => p.id === access.user.id) && <option value={access.user.id}>Saya</option>}
              {board.pic_options.filter((p) => p.id !== access?.user.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {board.can.manage && (
              <Button onClick={() => setMilestoneDialog('new')}><Plus className="mr-1 h-4 w-4" /> Milestone</Button>
            )}
          </div>
        </section>

        {/* b. Milestone program per program */}
        <SoftPanel id="milestone-program" title="Milestone program" subtitle={main?.type === 'SEKRETARIAT' ? 'Tahap program yang to-do-nya dipegang tim ini' : `Tahap program ${main?.direktorat_code ?? ''} dan tahap proposal`}>
          {filtered.groups.length === 0 ? (
            <EmptyState label={period === 'all' && !picId ? 'Belum ada milestone program untuk tim ini.' : 'Tidak ada milestone program pada filter ini.'} />
          ) : (
            <div className="space-y-4">
              {filtered.groups.map((group) => {
                const open = openPrograms[group.program.id] ?? (filtered.groups.length === 1 || period !== 'all' || !!picId);
                return (
                  <div key={group.program.id} className="rounded-[28px] bg-white/60 p-3 sm:p-4">
                    <button type="button" aria-expanded={open} onClick={() => setOpenPrograms((s) => ({ ...s, [group.program.id]: !open }))} className="flex w-full items-center gap-3 text-left">
                      {open ? <ChevronDown className="h-5 w-5 text-slate-500" /> : <ChevronRight className="h-5 w-5 text-slate-500" />}
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-semibold text-[#0b2447]">{group.program.name}</span>
                        <span className="text-sm text-slate-500">
                          {group.program.direktorat} · {group.program.sumber_dana} · {group.stages_done} dari {group.stages_total} tahap selesai
                          {group.late_count > 0 && <> · <span className="font-semibold text-red-600">{group.late_count} terlambat</span></>}
                        </span>
                      </span>
                      <Link to={`/program/${group.program.id}`} onClick={(e) => e.stopPropagation()} className="shrink-0 text-sm font-semibold text-blue-700 hover:underline">Detail program</Link>
                    </button>
                    {open && (() => {
                      // Tahap yang sudah selesai dilipat agar fokus pada tahap berjalan, terlambat, dan mendatang.
                      const finished = group.milestones.filter((m) => m.stage_done && !m.reopened_note);
                      const active = group.milestones.filter((m) => !finished.includes(m));
                      const expanded = showDone[group.program.id];
                      return (
                        <div className="mt-3 space-y-3">
                          {active.map(milestoneCard)}
                          {finished.length > 0 && (
                            <button type="button" onClick={() => setShowDone((s) => ({ ...s, [group.program.id]: !expanded }))} className="text-sm font-semibold text-blue-700 hover:underline">
                              {expanded ? 'Sembunyikan tahap selesai' : `Tampilkan ${finished.length} tahap selesai`}
                            </button>
                          )}
                          {expanded && finished.map(milestoneCard)}
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}
        </SoftPanel>

        {/* b2. Milestone custom */}
        <SoftPanel id="milestone-tim" title="Milestone tim" subtitle="Pekerjaan tim di luar program (harian, bulanan)">
          {filtered.custom.length === 0 ? (
            <EmptyState label={board.can.manage ? 'Belum ada milestone tim. Buat lewat tombol "+ Milestone".' : 'Belum ada milestone tim.'} />
          ) : <div className="space-y-3">{filtered.custom.map(milestoneCard)}</div>}
        </SoftPanel>

        {/* c. To-do belum ada tim */}
        <UnassignedTasks
          tasks={filtered.unassigned}
          teamId={unitId}
          teamName={unit.name}
          picOptions={board.pic_options}
          otherTeams={otherTeams}
          busy={assign.isPending}
          onOpenTask={selectTask}
          onAssign={(task, targetUnit, pic) => attempt(() => assign.mutateAsync({ taskId: task.id, input: { unitId: targetUnit, picUserId: pic } }), 'To-do berhasil di-assign.')}
        />

        {/* d. Timeline */}
        <BoardTimeline
          items={timelineItems}
          today={board.today}
          anchor={timelineAnchor ?? board.today}
          mode={timelineMode}
          onMode={setTimelineMode}
          onAnchor={setTimelineAnchor}
          onSelectTask={selectTask}
        />

        {/* e. Tautan kerja */}
        <LinkPanel
          data={linksQuery.data}
          loading={linksQuery.isLoading}
          error={linksQuery.error}
          onRetry={() => void linksQuery.refetch()}
          canManage={!!unit.capabilities.can_manage_links}
          onCreateGroup={(name, editPolicy) => attempt(() => createLinkGroup.mutateAsync({ unitId, input: { name, editPolicy } }), 'Grup tautan berhasil dibuat.')}
          onUpdateGroup={(id, patch) => attempt(() => updateLinkGroup.mutateAsync({ id, patch }), 'Grup tautan diperbarui.')}
          onDeleteGroup={(id) => attempt(() => archiveLinkGroup.mutateAsync(id), 'Grup tautan diarsipkan.')}
          onCreateLink={(input) => attempt(() => createLink.mutateAsync({ unitId, input }), 'Tautan berhasil ditambahkan.')}
          onUpdateLink={(id, patch) => attempt(() => updateLink.mutateAsync({ id, patch }), 'Tautan diperbarui.')}
          onDeleteLink={(id) => attempt(() => archiveLink.mutateAsync(id), 'Tautan diarsipkan.')}
        />
      </div>

      {selectedTaskId && (
        <TaskDrawer
          taskId={selectedTaskId}
          customMilestones={board.custom_milestones}
          onClose={() => selectTask(undefined)}
          onMessage={notify}
          onStageOffer={setOffer}
        />
      )}
      {milestoneDialog && (
        <CustomMilestoneDialog
          milestone={milestoneDialog === 'new' ? undefined : milestoneDialog}
          busy={createMilestone.isPending || updateMilestone.isPending}
          onClose={() => setMilestoneDialog(null)}
          onSave={(values) => attempt(
            () => (milestoneDialog === 'new'
              ? createMilestone.mutateAsync({ unitId, input: values })
              : updateMilestone.mutateAsync({ id: milestoneDialog.id, patch: values })),
            milestoneDialog === 'new' ? 'Milestone berhasil dibuat.' : 'Milestone diperbarui.',
          )}
          onArchive={milestoneDialog === 'new' ? undefined : () => attempt(() => archiveMilestone.mutateAsync(milestoneDialog.id), 'Milestone diarsipkan.')}
        />
      )}
      {proposalForm && proposalForm.milestone.program && (
        <SoftDialog
          wide
          title={proposalForm.mode === 'stage' ? `Update tahap proposal: ${proposalForm.milestone.title}` : `Update pencairan: ${proposalForm.milestone.title}`}
          onClose={() => { setProposalForm(null); void boardQuery.refetch(); }}
        >
          <p className="mb-4 text-sm text-slate-500">
            {proposalForm.milestone.program.name}.{' '}
            {proposalForm.mode === 'stage'
              ? 'Hanya proposal yang belum mencapai tahap ini yang ditampilkan. Tahap tujuan pindah massal sudah terisi.'
              : 'Ubah status pencairan per proposal di kolom pencairan.'}
          </p>
          <ProposalProgressForm
            programId={proposalForm.milestone.program.id}
            stageFilter={proposalForm.mode === 'stage' && proposalForm.milestone.proposal_stage ? proposalForm.milestone.proposal_stage : undefined}
            notify={(type, text) => notify(text, type === 'error')}
          />
        </SoftDialog>
      )}
      {reviseTarget && (
        <ReviseDeadlineDialog
          milestone={reviseTarget}
          busy={revise.isPending}
          onClose={() => setReviseTarget(null)}
          onSave={(targetDate, reason) => attempt(() => revise.mutateAsync({ milestoneId: reviseTarget.id, targetDate, reason }), 'Deadline tahap direvisi.')}
        />
      )}
    </AppShell>
  );
};
