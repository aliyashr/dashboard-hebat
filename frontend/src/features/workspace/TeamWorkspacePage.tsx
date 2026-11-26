// Halaman tim = satu halaman tanpa tab (redesign-milestone.md D.2). Progres tim di kanan atas (header),
// lalu kalender 7 hari (WeekCalendar), tiga kolom To-do | Milestone (timeline vertikal, klik = filter To-do) | Link list,
// dan di bawahnya to-do belum ada tim.
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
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
import type { BoardMilestone, StageCompletionOffer, Task, WorkTaskStatus } from '../../types/workspace';
import { LinkPanel } from './components/LinkPanel';
import { MilestoneColumn } from './components/MilestoneColumn';
import { TodoColumn, type NewTodoValues } from './components/TodoColumn';
import { UnassignedTasks } from './components/UnassignedTasks';
import { type TimelineItem } from './components/BoardTimeline';
import { WeekCalendar } from './components/WeekCalendar';
import { CustomMilestoneDialog, ReviseDeadlineDialog } from './components/BoardDialogs';
import { TaskDrawer } from './components/TaskDrawer';
import { ProgressLine, SoftDialog } from './components/ui';
import { ProposalProgressForm } from '../program-forms';

export const TeamWorkspacePage: React.FC = () => {
  const { unitId = '' } = useParams<{ unitId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { access } = useAccess();
  const boardQuery = useTeamBoard(unitId);
  const board = boardQuery.data;
  const linksQuery = useLinks(unitId);
  const teamsQuery = useMainUnitTeams(board?.unit.main_unit?.id);

  const [programFilter, setProgramFilter] = useState('');
  const [timelineAnchor, setTimelineAnchor] = useState<string | null>(null);
  const [milestoneDialog, setMilestoneDialog] = useState<BoardMilestone | 'new' | null>(null);
  const [reviseTarget, setReviseTarget] = useState<BoardMilestone | null>(null);
  const [offer, setOffer] = useState<StageCompletionOffer | null>(null);
  /** Tombol cepat milestone tahap proposal: form update tahap proposal / pencairan yang sudah ada. */
  const [proposalForm, setProposalForm] = useState<{ milestone: BoardMilestone; mode: 'stage' | 'pencairan' } | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  // Pesan sukses hilang sendiri setelah 3 detik; pesan galat tetap sampai ditutup.
  useEffect(() => {
    if (!message || message.error) return undefined;
    const timer = window.setTimeout(() => setMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [message]);
  const selectedTaskId = searchParams.get('task');
  const selectedMilestoneId = searchParams.get('milestone');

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
  const setParam = (key: string, value?: string | null) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value); else params.delete(key);
    setSearchParams(params, { replace: key === 'milestone' });
  };

  const onTaskStatus = (task: Task, status: WorkTaskStatus) => updateTask.mutate({ taskId: task.id, patch: { status } }, {
    onSuccess: (result) => {
      if (result.stage_started) notify('Tahap program dimulai karena to-do mulai dikerjakan.');
      if (result.stage_completion_offer) setOffer(result.stage_completion_offer);
    },
    onError: (error) => notify(getErrorMessage(error), true),
  });
  // Beberapa to-do dibuat berurutan dengan pengaturan yang sama. Bila satu gagal, yang sudah tersimpan tetap ada
  // dan pesan menyebut berapa yang berhasil.
  const onCreateTodo = async ({ milestoneId, picUserId, dueDate, items }: NewTodoValues) => {
    let saved = 0;
    const warnings = new Set<string>();
    try {
      for (const item of items) {
        const created = await createTask.mutateAsync({ milestoneId, input: { title: item.title, description: item.description || undefined, picUserId, dueDate, unitId } });
        created.warnings.forEach((w) => warnings.add(w));
        saved += 1;
      }
    } catch (error) {
      notify(`${saved ? `${saved} to-do tersimpan, sisanya gagal: ` : ''}${getErrorMessage(error)}`, true);
      return false;
    }
    const head = saved > 1 ? `${saved} to-do berhasil dibuat.` : 'To-do berhasil dibuat.';
    notify(warnings.size ? `${head} ${[...warnings].join(' ')}` : head);
    return true;
  };
  const onCompleteStage = (milestoneId: string) => attempt(() => completeStage.mutateAsync(milestoneId), 'Tahap program ditandai selesai.');

  const allMilestones = useMemo(
    () => (board ? [...board.program_groups.flatMap((g) => g.milestones), ...board.custom_milestones] : []),
    [board],
  );
  const shownMilestones = allMilestones.filter((m) => !programFilter || (programFilter === 'custom' ? m.kind === 'CUSTOM' : m.program?.id === programFilter));
  const selectedMilestone = allMilestones.find((m) => m.id === selectedMilestoneId) ?? null;
  const allTasks = useMemo(() => allMilestones.flatMap((m) => m.tasks), [allMilestones]);

  const timelineItems = useMemo<TimelineItem[]>(() => [
    ...allMilestones.filter((m) => m.deadline).map((m) => ({ type: 'MILESTONE' as const, id: m.id, title: m.title, date: m.deadline as string, done: m.stage_done || m.progress.percent >= 100, late: m.is_late })),
    ...allTasks.filter((t) => t.own_team && t.due_date).map((t) => ({ type: 'TASK' as const, id: t.id, title: t.title, date: t.due_date as string, done: t.status === 'SELESAI', late: t.is_late })),
  ], [allMilestones, allTasks]);

  if (boardQuery.isLoading) return <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Memuat tim...' }}><LoadingState /></AppShell>;
  if (boardQuery.isError || !board) return (
    <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Tim tidak ditemukan' }}>
      <ErrorState error={boardQuery.error ?? new Error('Unit tidak ditemukan.')} onRetry={() => void boardQuery.refetch()} />
      <Link to="/ruang-kerja" className="text-sm font-semibold text-blue-700 hover:underline">Kembali ke Ruang Kerja</Link>
    </AppShell>
  );

  const { unit } = board;
  const main = unit.main_unit;
  const readOnly = !board.can.edit;
  const otherTeams = (teamsQuery.data?.teams ?? []).map((t) => ({ id: t.id, name: t.name }));
  const programs = board.program_groups.map((g) => ({ id: g.program.id, name: g.program.name }));

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja', ...(main ? [{ label: main.name, to: `/ruang-kerja/unit/${main.id}` }] : []), unit.name],
        title: unit.name,
        description: (
          <>
            {readOnly && <span className="mr-2 inline-flex rounded-full bg-amber-100 px-3 py-0.5 align-middle text-sm font-semibold text-amber-800">Hanya lihat</span>}
            {main && <Link to={`/ruang-kerja/unit/${main.id}`} className="font-semibold text-blue-700 hover:underline">{main.name}</Link>}
            {' · '}{unit.member_count} anggota
            {unit.coordinators.length > 0 && <> · Koordinator {unit.coordinators.map((p) => p.name).join(', ')}</>}
          </>
        ),
        // Progres tim di kanan atas, sejajar judul.
        actions: (
          <section aria-label={`Progres ${unit.name}`} className="w-full rounded-[24px] bg-white/80 px-5 py-4 ring-1 ring-slate-200/70 backdrop-blur sm:w-[340px]">
            <div className="flex items-center justify-between gap-3 text-[15px]">
              <span className="flex min-w-0 items-center gap-2 font-medium text-[#0b2447]">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-blue-600" />
                <span className="truncate">Progres {unit.name}</span>
              </span>
              <span className="font-semibold text-blue-700">{board.progress.percent}%</span>
            </div>
            <div className="mt-2"><ProgressLine percent={board.progress.percent} /></div>
            <p className="mt-2 text-sm text-slate-500">
              {board.progress.done} dari {board.progress.total} to-do selesai
              {board.progress.late > 0 && <> · <span className="font-semibold text-red-600">{board.progress.late} terlambat</span></>}
            </p>
          </section>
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
        {/* Kalender 7 hari: milestone dan to-do tim berdasarkan deadline */}
        <WeekCalendar
          items={timelineItems}
          today={board.today}
          anchor={timelineAnchor ?? board.today}
          onAnchor={setTimelineAnchor}
          onSelectTask={(id) => setParam('task', id)}
        />

        {/* To-do | Milestone | Link list */}
        <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
          <TodoColumn
            tasks={allTasks}
            milestones={allMilestones}
            selectedMilestone={selectedMilestone}
            onSelectMilestone={(id) => setParam('milestone', id)}
            myId={access?.user.id}
            picOptions={board.pic_options}
            canCreate={board.can.create_task}
            busy={busy}
            onOpen={(id) => setParam('task', id)}
            onStatus={onTaskStatus}
            onCreate={onCreateTodo}
            onTake={(task) => void attempt(() => assign.mutateAsync({ taskId: task.id, input: { unitId } }), 'To-do diambil ke tim ini. Pilih PIC lewat tombol ubah.')}
          />
          <MilestoneColumn
            milestones={shownMilestones}
            programs={programs}
            programFilter={programFilter}
            onProgramFilter={setProgramFilter}
            today={board.today}
            selectedId={selectedMilestoneId}
            onSelect={(id) => setParam('milestone', id)}
            canCreate={board.can.manage}
            busy={busy}
            onCreate={() => setMilestoneDialog('new')}
            onEditCustom={setMilestoneDialog}
            onReviseDeadline={setReviseTarget}
            onCompleteStage={(m) => void onCompleteStage(m.id)}
            onUpdateProposal={(m) => setProposalForm({ milestone: m, mode: 'stage' })}
            onUpdatePencairan={(m) => setProposalForm({ milestone: m, mode: 'pencairan' })}
          />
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

        <UnassignedTasks
          tasks={board.unassigned_tasks}
          teamId={unitId}
          teamName={unit.name}
          picOptions={board.pic_options}
          otherTeams={otherTeams}
          busy={assign.isPending}
          onOpenTask={(id) => setParam('task', id)}
          onAssign={(task, targetUnit, pic) => attempt(() => assign.mutateAsync({ taskId: task.id, input: { unitId: targetUnit, picUserId: pic } }), 'To-do berhasil di-assign.')}
        />

      </div>

      {selectedTaskId && (
        <TaskDrawer taskId={selectedTaskId} customMilestones={board.custom_milestones} onClose={() => setParam('task')} onMessage={notify} onStageOffer={setOffer} />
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
