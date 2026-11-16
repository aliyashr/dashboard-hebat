import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, Search } from 'lucide-react';
import { ConfirmModal } from '../../../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { usePrograms, useProgramStages } from '../../../../hooks/queries';
import { formatIndoDate, todayISO } from '../../../../lib/format';
import { EditProgramModal } from '../../components/edit/EditProgramModal';
import { useArchiveProgram } from '../../hooks/useArchiveProgram';
import { CustomStageModal, type CustomStageDraft, type Notify } from '../../shared';
import { SelectedProgramCard } from './SelectedProgramCard';
import { StageEditorCard } from './StageEditorCard';
import { useProgramStageActions } from './useProgramStageActions';
import { getErrorMessage } from '../../../../lib/api';
import { AdminBlueHeader } from '../../components/AdminBlueHeader';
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
  const [programSearch, setProgramSearch] = useState('');
  const [customModal, setCustomModal] = useState<CustomStageDraft | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [mockDeletedIds, setMockDeletedIds] = useState<string[]>([]);
  const archiveMutation = useArchiveProgram();

  const program = programs.find((p) => p.id === selectedProgramId);
  const normalizedSearch = programSearch.trim().toLocaleLowerCase('id');
  const matchingPrograms = programs.filter((item) =>
    [item.nama_program, item.direktorat, item.sumber_dana, String(item.tahun_pelaksanaan)]
      .some((value) => value.toLocaleLowerCase('id').includes(normalizedSearch)),
  );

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

  return (
    <div className="admin-program-form w-full max-w-none space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {program ? (
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <Clock className="h-5 w-5 shrink-0 text-blue-600" />
            Update Timeline &amp; Progres Program
          </h3>
          {!lockedProgramId && (
          <button
            type="button"
            onClick={() => setSelectedProgramId('')}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Pilih Program Lain
          </button>
          )}
        </div>
      ) : (
        <AdminBlueHeader
          title={<span className="flex items-center gap-2"><Clock className="h-5 w-5 shrink-0 text-white" />Pilih Program untuk Diupdate</span>}
          description="Cari program berdasarkan nama, direktorat, sumber dana, atau tahun anggaran."
        />
      )}

      {!program && programs.length === 0 && (
        <EmptyState label="Belum ada program aktif. Buat program baru di tab pertama." />
      )}

      {!program && programs.length > 0 && (
        <section aria-label="Pilih program untuk diupdate" className="space-y-4">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <span className="sr-only">Cari program</span>
            <input
              type="search"
              value={programSearch}
              onChange={(event) => setProgramSearch(event.target.value)}
              placeholder="Cari nama program, direktorat, atau tahun..."
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">Program aktif</span>
            <span>{matchingPrograms.length} dari {programs.length}</span>
          </div>

          {matchingPrograms.length === 0 ? (
            <EmptyState label="Tidak ada program yang cocok dengan pencarian." />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {matchingPrograms.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedProgramId(item.id)}
                  className="group flex min-h-24 w-full items-center justify-between gap-4 rounded-xl border border-blue-200 bg-[#f8fafc] bg-gradient-to-r px-4 py-3 text-left text-blue-950 shadow-sm transition hover:from-blue-900/95 hover:via-blue-800/90 hover:to-blue-700/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-base font-bold text-blue-950 transition-colors group-hover:text-white">
                      {item.nama_program}
                    </span>

                    <span className="mt-1 block text-xs text-slate-600 transition-colors group-hover:text-blue-100">
                      {item.direktorat}{' '}
                      <span aria-hidden="true">·</span>{' '}
                      {item.sumber_dana}{' '}
                    </span>
                  </span>

                  <ArrowRight className="h-4 w-4 shrink-0 text-blue-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
                </button>
              ))}
            </div>
          )}
        </section>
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
        <div className="space-y-3">
          {stagesQuery.isLoading && (
            <LoadingState label="Memuat tahapan..." />
          )}

          {stagesQuery.isError && (
            <ErrorState
              error={stagesQuery.error}
              onRetry={() => stagesQuery.refetch()}
            />
          )}

          <div
            className={`max-h-[560px] space-y-3 overflow-y-auto pr-1 ${
              actions.busy
                ? 'pointer-events-none opacity-70'
                : ''
            }`}
          >
            {stages.map((stg) => (
              <StageEditorCard
                key={stg.schedule_id}
                stage={stg}
                today={today}
                actions={actions}
              />
            ))}
          </div>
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
