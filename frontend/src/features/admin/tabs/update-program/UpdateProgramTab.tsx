import React, { useEffect, useState } from 'react';
import { Clock, PlusCircle } from 'lucide-react';
import { ConfirmModal } from '../../../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { usePrograms, useProgramStages } from '../../../../hooks/queries';
import { formatIndoDate, todayISO } from '../../../../lib/format';
import { EditProgramModal } from '../../../programs/components/edit/EditProgramModal';
import { useArchiveProgram } from '../../../programs/useArchiveProgram';
import { CustomStageModal, type CustomStageDraft, type Notify, ProgramSelect } from '../../shared';
import { SelectedProgramCard } from './SelectedProgramCard';
import { StageEditorCard } from './StageEditorCard';
import { useProgramStageActions } from './useProgramStageActions';
import { getErrorMessage } from '../../../../lib/api';

/** Tab 2: update target, realisasi, berkas bukti, dan tahap kustom per program. */
export const UpdateProgramTab: React.FC<{ notify: Notify }> = ({ notify }) => {
  const today = todayISO();
  const programsQuery = usePrograms();
  const programs = programsQuery.data ?? [];

  const [selectedProgramId, setSelectedProgramId] = useState('');
  const [customModal, setCustomModal] = useState<CustomStageDraft | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const archiveMutation = useArchiveProgram();

  useEffect(() => {
    if (!selectedProgramId && programs.length) {
      setSelectedProgramId(programs[0].id);
    }
  }, [programs, selectedProgramId]);

  const program = programs.find((p) => p.id === selectedProgramId);

  const stagesQuery = useProgramStages(program?.id);
  const stages = stagesQuery.data ?? [];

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

    archiveMutation.mutate(program.id, {
      onSuccess: () => {
        setDeleteOpen(false);
        setSelectedProgramId('');
        notify('success', `Program "${program.nama_program}" berhasil diarsipkan.`);
      },
      onError: (error) => notify('error', getErrorMessage(error)),
    });
  };

  return (
    <div className="w-full max-w-none space-y-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <Clock className="h-5 w-5 text-blue-600" />
            Update Timeline & Progres Pelaksanaan Program
          </h3>

          <p className="mt-0.5 text-xs text-slate-500">
            Status <strong>overdue dihitung otomatis</strong> dari tanggal target.
            Perubahan target wajib disertai alasan revisi.
          </p>
        </div>

        <ProgramSelect
          programs={programs}
          value={selectedProgramId}
          onChange={setSelectedProgramId}
          label="Pilih Program:"
        />
      </div>

      {!program && (
        <EmptyState label="Belum ada program. Buat program baru di tab pertama." />
      )}

      {program && (
        <SelectedProgramCard
          program={program}
          onEdit={() => setEditOpen(true)}
          onDelete={() => setDeleteOpen(true)}
        />
      )}

      {program && (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label className="block text-xs font-bold text-slate-800">
              Kelola Timeline Rancangan & Realisasi Tahapan:
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openCustomModal}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-purple-700"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Sisipkan Tahapan Kustom
              </button>

              <span className="text-[11px] text-slate-400">
                Hari ini:{' '}
                <strong>{formatIndoDate(today)}</strong>
              </span>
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
            Program{' '}
            <strong className="font-bold text-slate-700">
              {program?.nama_program}
            </strong>{' '}akan diarsipkan dan disembunyikan dari daftar aktif serta katalog publik. Data dan riwayatnya tetap tersimpan.
          </>
        }
        confirmLabel="Hapus Program"
        onConfirm={handleArchive}
        onCancel={() => setDeleteOpen(false)}
        busy={archiveMutation.isPending}
      />
    </div>
  );
};