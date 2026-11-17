// =============================================================================
// FORM BERSAMA PROGRAM & PROPOSAL (Tahap 0, beku)
// Diekstrak dari Panel Admin lama. Perilaku dan validasi sama; yang ditambahkan hanya
// prop opsional `programId` (kunci program) dan penyaringan berdasarkan permission.
// Dipakai Jalur B (ruang Update Program) dan Jalur D (Program & Proposal).
// Impor HANYA dari file ini, jangan dari subfolder tabs/.
// =============================================================================

/** Panel 4 tab (pengganti halaman /admin), tab disaring permission. */
export { ProgramActionsPanel, type ProgramActionTabId } from './ProgramActionsPanel';

/** Buat program baru (POST /api/admin/programs). Butuh PROGRAM_MANAGE. */
export { CreateProgramTab as ProgramCreateForm } from './tabs/create-program/CreateProgramTab';
/** Pop-up buat program (aditif, 17 Nov 2026). Props: { notify, onClose }. */
export { ProgramCreateDialog } from './components/ProgramCreateDialog';

/**
 * Update jadwal tahap: target + alasan NCE, realisasi, dokumen tahap, tahap kustom, edit/hapus program.
 * Props: { notify, programId? }. Butuh PROGRAM_STAGE_UPDATE (edit/hapus program: PROGRAM_MANAGE).
 */
export { UpdateProgramTab as ProgramStageUpdateForm } from './tabs/update-program/UpdateProgramTab';
export { StageEditorCard } from './tabs/update-program/StageEditorCard';
export { useProgramStageActions } from './tabs/update-program/useProgramStageActions';

/** Upload Excel proposal (pratinjau + simpan). Props: { notify, programId? }. Butuh PROPOSAL_UPLOAD. */
export { UploadProposalsTab as ProposalUploadForm } from './tabs/upload-proposals/UploadProposalsTab';

/**
 * Pindah tahap proposal (satuan & massal), status pencairan, arsip proposal.
 * Props: { notify, programId? }. Butuh PROPOSAL_STAGE_UPDATE / PENCAIRAN_UPDATE / PROPOSAL_UPLOAD.
 */
export { UpdateProposalsTab as ProposalProgressForm } from './tabs/update-proposals/UpdateProposalsTab';
export { PencairanSelect, PencairanSelect as PencairanForm } from './tabs/update-proposals/PencairanSelect';
export { ProposalStageForm, type ProposalStageFormProps } from './components/ProposalStageForm';

/** Modal edit detail program (PATCH /api/admin/programs/:id). */
export { EditProgramModal as ProgramEditModal, EditProgramModal as ProgramEditForm } from './components/edit/EditProgramModal';
export { useArchiveProgram } from './hooks/useArchiveProgram';
export { StageEditorCard as StageUpdatePanel } from './tabs/update-program/StageEditorCard';
export { BulkActionBar as ProposalBulkStageBar } from './tabs/update-proposals/BulkActionBar';

/** Notifikasi & util bersama. */
export { AdminNotification } from './components/AdminNotification';
export { useNotification } from './hooks/useNotification';
export { CustomStageModal, DateCommitInput, ProgramSelect, type Notify, type CustomStageDraft } from './shared';
export { useManageableDirektorats } from './shared/useManageableDirektorats';
