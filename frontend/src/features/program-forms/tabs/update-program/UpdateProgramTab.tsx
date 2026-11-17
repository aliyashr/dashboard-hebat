import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ConfirmModal } from '../../../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { usePrograms, useProgramStages } from '../../../../hooks/queries';
import { todayISO } from '../../../../lib/format';
import { getStageStatus } from '../../../../lib/stageStatus';
import { ProgramPicker } from './ProgramPicker';
import { EditProgramModal } from '../../components/edit/EditProgramModal';
import { useArchiveProgram } from '../../hooks/useArchiveProgram';
import { CustomStageModal, type CustomStageDraft, type Notify } from '../../shared';
import { SelectedProgramCard } from './SelectedProgramCard';
import { StageEditorCard } from './StageEditorCard';
import { useProgramStageActions } from './useProgramStageActions';
import { getErrorMessage } from '../../../../lib/api';
import { filterByScope, scopeHas, useAccess } from '../../../../hooks/useAccess';

/**
 * Tab 2: update target, realisasi, berkas bukti, dan tahap kustom per program.
 * `programId` (opsional): program dikunci tanpa langkah pilih program (ruang Update Program, halaman Program).
 * Daftar program dibatasi cakupan PROGRAM_STAGE_UPDATE; edit/hapus program hanya dengan PROGRAM_MANAGE.
 */
export const UpdateProgramTab: React.FC<{ notify: Notify; programId?: string }> = ({ notify, programId: lockedProgramId }) => {
  const today = todayISO();
  const programsQuery = usePrograms();
  const { scope } = useAccess();
  const programs = filterByScope(programsQuery.data ?? [], scope('stage_update'));

  const [selectedProgramId, setSelectedProgramId] = useState(lockedProgramId ?? '');
  const [stageFilter, setStageFilter] = useState<'ALL' | 'TODO' | 'DONE'>('ALL');
  const [customModal, setCustomModal] = useState<CustomStageDraft | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [mockDeletedIds, setMockDeletedIds] = useState<string[]>([]);
  const archiveMutation = useArchiveProgram();

  const program = programs.find((p) => p.id === selectedProgramId);

  const stagesQuery = useProgramStages(program?.id);
  const stages = stagesQuery.data ?? [];
  const [releaseOpen, setReleaseOpen] = useState(false);
  const skDirjenStage = stages.find(
    (stage) =>
      stage.stage_no === 7 &&
      stage.stage_name === 'SK Dirjen Penetapan Juknis',
  );

  const callForProposalStage = stages.find(
    (stage) =>
      stage.stage_no === 8 &&
      stage.stage_name === 'Call for Proposal',
  );

  const canReleaseProgram =
    Boolean(skDirjenStage?.actual_end) ||
    Boolean(callForProposalStage?.is_current);

  const handleMockRelease = () => {
    setReleaseOpen(false);
    notify('success', 'Program berhasil dirilis');
  };

  const actions = useProgramStageActions(
    program?.id,
    notify,
    () => setCustomModal(null),
  );

  if (programsQuery.isLoading) {
    return <LoadingState label="Memuat daftar program..." />;
  }

  if (programsQuery.isError) {
    return (
      <ErrorState
        error={programsQuery.error}
        onRetry={() => programsQuery.refetch()}
      />
    );
  }

  const standardStages = stages.filter(
    (s) => !s.is_custom && s.master_order !== null,
  );

  const openCustomModal = () =>
    setCustomModal({
      name: '',
      category: 'Pelaksanaan',
      targetDate: today,
      insertAfterOrder:
        standardStages.find((s) => s.is_current)?.master_order ??
        standardStages[standardStages.length - 1]?.master_order ??
        1,
    });

  const handleArchive = () => {
    if (!program) return;

    const deletedProgramId = program.id;

    archiveMutation.mutate(program.id, {
      onSuccess: () => {
        setDeleteOpen(false);
        setSelectedProgramId('');

        notify('success', 'Program berhasil dihapus', {
          label: 'Undo',
          onClick: () => {
            setMockDeletedIds((prev) =>
              prev.filter((id) => id !== deletedProgramId)
            );

            notify('success', 'Penghapusan program dibatalkan');
          },
        });
      },
      onError: (error) => notify('error', getErrorMessage(error)),
    });
  };

  const visiblePrograms = programs.filter(
    (item) => !mockDeletedIds.includes(item.id),
  );

  const statuses = stages.map((stage) => ({ stage, status: getStageStatus(stage, today) }));
  const doneCount = statuses.filter(({ status }) => status.isCompleted).length;
  const overdueCount = statuses.filter(({ status }) => status.isOverdue).length;
  const shownStages = statuses.filter(({ status }) => stageFilter === 'ALL' || (stageFilter === 'DONE' ? status.isCompleted : !status.isCompleted));

  return (
    <div className="admin-program-form w-full max-w-none space-y-5 soft-panel p-5 sm:p-7">
      {program && !lockedProgramId && (
        <button
          type="button"
          onClick={() => setSelectedProgramId('')}
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Pilih program lain
        </button>
      )}

      {!program && programs.length === 0 && (
        <EmptyState label="Belum ada program aktif. Buat program baru di tab pertama." />
      )}

      {!program && visiblePrograms.length > 0 && (
        <ProgramPicker programs={visiblePrograms} onSelect={setSelectedProgramId} />
      )}

      {program && (
        <SelectedProgramCard
          program={program}
          stages={stages}
          onEdit={() => setEditOpen(true)}
          onRelease={() => setReleaseOpen(true)}
          canRelease={canReleaseProgram}
          onInsertCustomStage={openCustomModal}
          onDelete={() => setDeleteOpen(true)}
          canManage={scopeHas(scope('manage'), program.direktorat)}
        />
      )}

      {program && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-semibold tracking-tight text-[#0b2447]">Tahapan program</h3>
              <p className="mt-0.5 text-sm text-slate-500">
                {doneCount} dari {stages.length} tahap selesai{overdueCount ? ` · ` : ''}{overdueCount ? <span className="font-semibold text-rose-600">{overdueCount} overdue</span> : null}.
                {' '}Ubah tanggal langsung pada kolomnya; perubahan tersimpan otomatis.
              </p>
            </div>
            <div className="inline-flex rounded-2xl bg-white p-1.5 shadow-sm" role="group" aria-label="Saring tahapan">
              {([['ALL', 'Semua'], ['TODO', 'Belum selesai'], ['DONE', 'Selesai']] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={stageFilter === value} onClick={() => setStageFilter(value)}
                  className={`rounded-xl px-4 py-2 text-sm transition ${stageFilter === value ? 'bg-[#0b2447] font-semibold text-white' : 'font-medium text-slate-600 hover:bg-slate-100'}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {stagesQuery.isLoading && (
            <LoadingState label="Memuat tahapan..." />
          )}

          {stagesQuery.isError && (
            <ErrorState
              error={stagesQuery.error}
              onRetry={() => stagesQuery.refetch()}
            />
          )}

          <ol className={`space-y-3 ${actions.busy ? 'pointer-events-none opacity-70' : ''}`}>
            {shownStages.map(({ stage: stg }) => (
              <li key={stg.schedule_id}>
                <StageEditorCard stage={stg} today={today} actions={actions} />
              </li>
            ))}
          </ol>
          {!stagesQuery.isLoading && shownStages.length === 0 && (
            <EmptyState label="Tidak ada tahapan pada filter ini." className="rounded-3xl bg-white/70" />
          )}
        </div>
      )}

      {editOpen && program && (
        <EditProgramModal
          programId={program.id}
          onClose={() => setEditOpen(false)}
          onSaved={(msg) => notify('success', msg)}
        />
      )}

      {customModal && program && (
        <CustomStageModal
          initial={customModal}
          submitting={actions.isAddingCustom}
          afterOptions={standardStages.map((s) => ({
            order: s.master_order as number,
            label: `Tahap ${s.stage_no}: ${s.stage_name}`,
          }))}
          onClose={() => setCustomModal(null)}
          onSubmit={actions.addCustom}
        />
      )}

      <ConfirmModal
        open={deleteOpen}
        title="Hapus Program?"
        message={
          <>
            Apakah Anda yakin ingin menghapus{' '}
            <strong className="font-bold text-slate-700">
              {program?.nama_program}
            </strong>
            ?
          </>
        }
        confirmLabel="Hapus Program"
        onConfirm={handleArchive}
        onCancel={() => setDeleteOpen(false)}
        busy={archiveMutation.isPending}
      />

      <ConfirmModal
        open={releaseOpen}
        title="Rilis Program ke Website Publik?"
        message={
          <>
            Program yang sudah dirilis dapat dilihat dan diakses oleh publik.
          </>
        }
        confirmLabel="Rilis"
        confirmButtonClassName="w-full rounded-xl border border-[#a8dc61] bg-[#d1fae5] px-4 py-2.5 text-xs font-bold text-[#0a6249] shadow-sm transition hover:bg-[#b9ed6c] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        onConfirm={handleMockRelease}
        onCancel={() => setReleaseOpen(false)}
      />
    </div>
  );
};
