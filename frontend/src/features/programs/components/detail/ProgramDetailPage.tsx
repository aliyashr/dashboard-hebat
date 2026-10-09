import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  CreditCard,
  FileText,
  Info,
  Pencil,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import {
  useNavigate,
  useParams,
} from 'react-router-dom';

import { DashboardLayout } from '../../../../components/layout/DashboardLayout';
import { ConfirmModal } from '../../../../components/ui/ConfirmModal';
import {
  ErrorState,
  LoadingState,
} from '../../../../components/ui/QueryState';
import { useAuth } from '../../../../context/AuthContext';

import {
  useProgramDetail,
  useProgramStages,
  useProposalSummary,
  useProposals,
} from '../../../../hooks/queries';

import {
  formatRupiah,
  isCair,
  PENCAIRAN_LABELS,
} from '../../../../lib/format';

import type {
  PencairanInfo,
  ProgramListItem,
  ProgramStatus,
  TahapPencairan,
} from '../../../../types/api';

import { AdminNotification } from '../../../admin/components/AdminNotification';
import { useNotification } from '../../../admin/hooks/useNotification';

import { useArchiveProgram } from '../../useArchiveProgram';

import { EditProgramModal } from '../edit/EditProgramModal';
import { ProgramProposalsTab } from './ProgramProposalsTab';
import { ProgramTimelineTab } from './ProgramTimelineTab';

type ProgramDetailTab =
  | 'information'
  | 'timeline'
  | 'proposals';

/* =========================================================
   UI HELPERS & BADGES
========================================================= */

const StatusBadgePill: React.FC<{ status: ProgramStatus; className?: string }> = ({
  status,
  className = '',
}) => {
  const config = {
    Perumusan: {
      bg: 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]',
      dot: 'bg-[#d97706]',
    },
    Pelaksanaan: {
      bg: 'bg-[#e0e7ff] text-[#3730a3] border-[#c7d2fe]',
      dot: 'bg-[#4f46e5]',
    },
    Selesai: {
      bg: 'bg-[#dcfce7] text-[#166534] border-[#bbf7d0]',
      dot: 'bg-[#16a34a]',
    },
  }[status] || {
    bg: 'bg-slate-100 text-slate-800 border-slate-200',
    dot: 'bg-slate-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold ${config.bg} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {status}
    </span>
  );
};

const DisbursementBadge: React.FC<{ status: string }> = ({ status }) => {
  const normalized = status.toLocaleLowerCase('id');

  let config = {
    bg: 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]',
    dot: 'bg-[#d97706]',
  };

  if (normalized.includes('cair') && !normalized.includes('belum')) {
    config = {
      bg: 'bg-[#dcfce7] text-[#166534] border-[#bbf7d0]',
      dot: 'bg-[#16a34a]',
    };
  } else if (normalized.includes('verifikasi')) {
    config = {
      bg: 'bg-[#dbeafe] text-[#1e40af] border-[#bfdbfe]',
      dot: 'bg-[#2563eb]',
    };
  } else if (normalized.includes('dikembalikan') || normalized.includes('tolak')) {
    config = {
      bg: 'bg-[#fee2e2] text-[#991b1b] border-[#fecaca]',
      dot: 'bg-[#dc2626]',
    };
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold ${config.bg}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {status}
    </span>
  );
};

const DISBURSEMENT_STAGES: TahapPencairan[] = [
  'TAHAP_1',
  'TAHAP_2',
];

const DISBURSEMENT_LABELS: Record<TahapPencairan, string> = {
  TAHAP_1: 'Tahap I',
  TAHAP_2: 'Tahap II',
};

const getProgressPercentage = (completed: number, total: number) => {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((completed / total) * 100));
};

const getDisbursementRows = (
  proposals: Array<{
    pencairan: Partial<Record<TahapPencairan, PencairanInfo | null>>;
  }>,
) => {
  return DISBURSEMENT_STAGES.map((tahap) => {
    const items = proposals
      .map((proposal) => proposal.pencairan?.[tahap])
      .filter((item): item is PencairanInfo => Boolean(item));

    const jumlah = items.reduce(
      (total, item) => total + Number(item.jumlah || 0),
      0,
    );

    const cairCount = items.filter((item) => isCair(item.status)).length;

    let status = 'Belum diajukan';

    if (items.length === 0) {
      status = 'Belum diajukan';
    } else if (cairCount === proposals.length && proposals.length > 0) {
      status = 'Dicairkan';
    } else if (cairCount > 0) {
      status = 'Sebagian dicairkan';
    } else {
      const latest = items[items.length - 1];
      status = PENCAIRAN_LABELS[latest.status] ?? latest.status;
    }

    return {
      tahap,
      label: DISBURSEMENT_LABELS[tahap],
      jumlah,
      status,
    };
  });
};

/* =========================================================
   PAGE
========================================================= */

export const ProgramDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const { notification, notify, dismiss } = useNotification();
  const archiveMutation = useArchiveProgram();

  const [activeTab, setActiveTab] = useState<ProgramDetailTab>('information');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);

  /* =======================================================
     QUERY
  ======================================================== */

  const detailQuery = useProgramDetail(id);
  const stagesQuery = useProgramStages(id);

  const proposalsQuery = useProposals(
    {
      program_id: id ?? '',
      page: 1,
      limit: 100,
    },
    {
      enabled: Boolean(id),
    },
  );

  const proposalSummaryQuery = useProposalSummary({
    program_id: id ?? '',
  });

  const program = detailQuery.data;
  const stages = stagesQuery.data ?? [];
  const proposals = proposalsQuery.data?.data ?? [];

  /* =======================================================
     PERMISSION
  ======================================================== */

  const canEdit =
    user?.role === 'UPDATER' ||
    user?.role === 'OPERATOR';

  const canViewProposals = user?.role !== 'OPERATOR';

  /* =======================================================
     STAGE SUMMARY
  ======================================================== */

  const completedStages = useMemo(
    () => stages.filter((stage) => Boolean(stage.actual_end)).length,
    [stages],
  );

  const currentStage = useMemo(
    () => stages.find((stage) => stage.is_current) ?? null,
    [stages],
  );

  const progressPercentage = getProgressPercentage(
    completedStages,
    stages.length,
  );

  const releaseStage = stages.find(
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
    Boolean(releaseStage?.actual_end) ||
    Boolean(callForProposalStage?.is_current);

  /* =======================================================
     FINANCIAL SUMMARY
  ======================================================== */

  const totalDanaDisetujui =
    proposalSummaryQuery.data?.keuangan?.total_dana_disetujui ??
    program?.total_dana_proposal ??
    0;

  const totalDanaCair =
    proposalSummaryQuery.data?.keuangan?.total_dana_cair ?? 0;

  const persentaseCair =
    proposalSummaryQuery.data?.keuangan?.persentase_cair ??
    (totalDanaDisetujui > 0
      ? Number(((totalDanaCair / totalDanaDisetujui) * 100).toFixed(1))
      : 0);

  const persentaseCairAman = Number.isFinite(persentaseCair)
    ? Math.min(100, Math.max(0, persentaseCair))
    : 0;

  const disbursementRows = useMemo(
    () =>
      getDisbursementRows(
        proposals.map((proposal) => ({
          pencairan: proposal.pencairan,
        })),
      ),
    [proposals],
  );

  /* =======================================================
     ADAPTER
  ======================================================== */

  const programListItem = useMemo<ProgramListItem | null>(() => {
    if (!program) return null;

    return {
      id: program.id,
      nama_program: program.nama_program,
      direktorat: program.direktorat,
      sumber_dana: program.sumber_dana,
      status: program.status,
      progress_percentage: progressPercentage,
      is_overdue: stages.some((stage) => stage.is_overdue),
      tahun_pelaksanaan: program.tahun_pelaksanaan,
      total_anggaran: program.total_anggaran,
      total_proposal_count: program.total_proposal_count,
      deskripsi: program.deskripsi,
      total_tahapan: stages.length,
      tahapan_selesai: completedStages,
      tahap_aktif: currentStage
        ? {
            nomor: currentStage.stage_no,
            nama: currentStage.stage_name,
          }
        : null,
    };
  }, [program, stages, progressPercentage, completedStages, currentStage]);

  /* =======================================================
     ACTION
  ======================================================== */

  const handleBack = () => {
    navigate('/programs');
  };

  const handleArchive = () => {
    if (!program) return;

    archiveMutation.mutate(program.id, {
      onSuccess: () => {
        setDeleteOpen(false);
        navigate('/programs');
      },
      onError: (error) => {
        notify(
          'error',
          error instanceof Error
            ? error.message
            : 'Program gagal diarsipkan.',
        );
      },
    });
  };

  const handleMockRelease = () => {
    setReleaseOpen(false);
    notify('success', 'Program berhasil dirilis');
  };

  if (!id) {
    return (
      <DashboardLayout>
        <div className="w-full">
          <ErrorState
            error={new Error('ID program tidak ditemukan pada URL.')}
            onRetry={handleBack}
          />
        </div>
      </DashboardLayout>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <DashboardLayout>
        <div className="w-full">
          <LoadingState label="Memuat detail program..." />
        </div>
      </DashboardLayout>
    );
  }

  if (detailQuery.isError || !program || !programListItem) {
    return (
      <DashboardLayout>
        <div className="w-full">
          <ErrorState
            error={
              detailQuery.error ?? new Error('Data program tidak ditemukan.')
            }
            onRetry={() => detailQuery.refetch()}
          />
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Direktori Program
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="w-full space-y-5 pb-10">
        {notification && (
          <AdminNotification
            notification={notification}
            onDismiss={dismiss}
          />
        )}

        {/* =================================================
            HEADER CARD (BLUE GRADIENT + EMBEDDED TABS)
        ================================================== */}
        <header className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-r from-[#17389a] via-[#1d48be] to-[#2557ce] px-5 pt-6 text-white shadow-md sm:px-7 sm:pt-6">
          {/* Subtle decorative circles on the right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-80 w-80 rounded-full bg-white/5 blur-xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-12 top-1/2 h-56 w-56 -translate-y-1/2 rounded-full border border-white/10 bg-white/5"
          />

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            {/* Left: Back Button & Program Title & Meta Badges */}
            <div className="flex items-start gap-3.5 sm:gap-4">
              <button
                type="button"
                onClick={handleBack}
                aria-label="Kembali ke daftar program"
                className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ArrowLeft className="h-5 w-5" strokeWidth={2.5} />
              </button>

              <div className="min-w-0 flex-1">
                <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {program.nama_program}
                </h1>

                {/* Status, Direktorat, Sumber Dana chips */}
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <StatusBadgePill status={program.status} />

                  <span className="inline-flex items-center rounded-full border border-white/20 bg-white/15 px-3 py-0.5 text-xs font-semibold text-white">
                    {program.direktorat}
                  </span>

                  <span className="inline-flex items-center rounded-full border border-white/20 bg-white/15 px-3 py-0.5 text-xs font-semibold text-white">
                    {program.sumber_dana}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Action Buttons */}
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <button
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Pencil className="h-4 w-4" />
                  Edit Detail
                </button>

                <button
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-red-600 shadow-sm transition hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Trash2 className="h-4 w-4" />
                  Hapus
                </button>

                <button
                  type="button"
                  onClick={() => setReleaseOpen(true)}
                  disabled={!canReleaseProgram}
                  className={
                    canReleaseProgram
                      ? 'inline-flex items-center gap-1.5 rounded-lg bg-[#f59e0b] px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-[#d97706] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
                      : 'inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white/50'
                  }
                >
                  <Upload className="h-4 w-4" />
                  Rilis Program
                </button>
              </div>
            )}
          </div>

          {/* Embedded Tabs */}
          <div className="relative mt-6 border-t border-white/15">
            <nav className="flex gap-6 overflow-x-auto text-sm" aria-label="Program tabs">
              {/* Tab Informasi */}
              <button
                type="button"
                onClick={() => setActiveTab('information')}
                className={`inline-flex items-center gap-2 border-b-2 py-3.5 text-sm font-bold transition ${
                  activeTab === 'information'
                    ? 'border-amber-400 text-white'
                    : 'border-transparent text-white/70 hover:text-white'
                }`}
              >
                <Info className="h-4 w-4" />
                Informasi
              </button>

              {/* Tab Tahapan */}
              <button
                type="button"
                onClick={() => setActiveTab('timeline')}
                className={`inline-flex items-center gap-2 border-b-2 py-3.5 text-sm font-bold transition ${
                  activeTab === 'timeline'
                    ? 'border-amber-400 text-white'
                    : 'border-transparent text-white/70 hover:text-white'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>Tahapan</span>
                <span className="rounded-full bg-blue-900/60 px-2 py-0.5 text-xs font-semibold text-blue-200">
                  {stages.length}
                </span>
              </button>

              {/* Tab Proposal */}
              {canViewProposals && (
                <button
                  type="button"
                  onClick={() => setActiveTab('proposals')}
                  className={`inline-flex items-center gap-2 border-b-2 py-3.5 text-sm font-bold transition ${
                    activeTab === 'proposals'
                      ? 'border-amber-400 text-white'
                      : 'border-transparent text-white/70 hover:text-white'
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  <span>Proposal</span>
                  <span className="rounded-full bg-blue-900/60 px-2 py-0.5 text-xs font-semibold text-blue-200">
                    {program.total_proposal_count}
                  </span>
                </button>
              )}
            </nav>
          </div>
        </header>

        {/* =================================================
            TAB CONTENT: INFORMASI
        ================================================== */}
        {activeTab === 'information' && (
          <div className="space-y-5">
            {/* Card: Informasi Program */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <Info aria-hidden="true" className="h-4 w-4" />
                </span>
                <h2 className="text-base font-bold text-slate-800">
                  Informasi Program
                </h2>
              </div>

              {/* 3-Column Info Grid */}
              <div className="mt-5 grid grid-cols-1 gap-y-5 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                {/* 1. Nama Program */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    NAMA PROGRAM
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900 sm:text-base">
                    {program.nama_program}
                  </p>
                </div>

                {/* 2. Direktorat */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    DIREKTORAT
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900 sm:text-base">
                    {program.direktorat}
                  </p>
                </div>

                {/* 3. Sumber Dana */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    SUMBER DANA
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900 sm:text-base">
                    {program.sumber_dana}
                  </p>
                </div>

                {/* 4. Status */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    STATUS
                  </p>
                  <div className="mt-1.5">
                    <StatusBadgePill status={program.status} />
                  </div>
                </div>

                {/* 5. Tahun Pelaksanaan */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    TAHUN PELAKSANAAN
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900 sm:text-base">
                    {program.tahun_pelaksanaan}
                  </p>
                </div>

                {/* 6. Total Proposal */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    TOTAL PROPOSAL
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900 sm:text-base">
                    {program.total_proposal_count} proposal
                  </p>
                </div>
              </div>

              {/* Box Deskripsi */}
              <div className="mt-5 rounded-xl border border-slate-100 bg-[#f8fafc] p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  DESKRIPSI
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {program.deskripsi ||
                    `Program ${program.nama_program} di bawah naungan Direktorat ${program.direktorat} dengan sumber pendanaan ${program.sumber_dana}.`}
                </p>
              </div>
            </section>

            {/* 2 Side-by-Side Cards: Ringkasan Dana & Status Pencairan */}
            <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2">
              {/* Card 1: Ringkasan Dana */}
              <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                      <Wallet aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <h2 className="text-base font-bold text-slate-800">
                      Ringkasan Dana
                    </h2>
                  </div>

                  {/* 3 Mini Cards - Single Line Nominal & Proportional Text */}
                  <div className="mt-5 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
                    {/* Total Anggaran */}
                    <div className="min-w-0 rounded-xl bg-[#2563eb] p-3.5 text-white shadow-sm sm:p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-100">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" />
                        <span className="truncate">TOTAL ANGGARAN</span>
                      </div>
                      <p
                        className="mt-2 truncate whitespace-nowrap text-base font-extrabold tracking-tight sm:text-lg xl:text-xl"
                        title={formatRupiah(program.total_anggaran)}
                      >
                        {formatRupiah(program.total_anggaran)}
                      </p>
                      <p className="mt-1 truncate text-xs text-blue-100/80">
                        Dialokasikan program
                      </p>
                    </div>

                    {/* Dana Proposal */}
                    <div className="min-w-0 rounded-xl border border-amber-200/70 bg-[#fef9c3]/50 p-3.5 sm:p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                        <span className="truncate">DANA PROPOSAL</span>
                      </div>
                      <p
                        className="mt-2 truncate whitespace-nowrap text-base font-extrabold tracking-tight text-slate-900 sm:text-lg xl:text-xl"
                        title={formatRupiah(totalDanaDisetujui)}
                      >
                        {formatRupiah(totalDanaDisetujui)}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {program.total_proposal_count} proposal
                      </p>
                    </div>

                    {/* Total Dana Cair */}
                    <div className="min-w-0 rounded-xl border border-blue-100 bg-[#eff6ff] p-3.5 sm:p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                        <span className="truncate">TOTAL DANA CAIR</span>
                      </div>
                      <p
                        className="mt-2 truncate whitespace-nowrap text-base font-extrabold tracking-tight text-slate-900 sm:text-lg xl:text-xl"
                        title={formatRupiah(totalDanaCair)}
                      >
                        {formatRupiah(totalDanaCair)}
                      </p>
                      <p className="mt-1 truncate text-xs font-semibold text-blue-600">
                        Realisasi {persentaseCairAman}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-6">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-500">
                      Realisasi pencairan
                    </span>
                    <span className="font-bold text-blue-600">
                      {persentaseCairAman}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-500"
                      style={{ width: `${persentaseCairAman}%` }}
                    />
                  </div>
                </div>
              </section>

              {/* Card 2: Status Pencairan */}
              <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <CreditCard aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <h2 className="text-base font-bold text-slate-800">
                      Status Pencairan
                    </h2>
                  </div>

                  {proposalsQuery.isLoading ? (
                    <div className="py-8">
                      <LoadingState label="Memuat status pencairan..." />
                    </div>
                  ) : proposalsQuery.isError ? (
                    <div className="py-8">
                      <ErrorState
                        error={proposalsQuery.error}
                        onRetry={() => proposalsQuery.refetch()}
                      />
                    </div>
                  ) : (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-400">
                            <th scope="col" className="py-3 pr-4 font-bold">
                              TAHAP
                            </th>
                            <th scope="col" className="py-3 px-4 text-right font-bold">
                              JUMLAH CAIR
                            </th>
                            <th scope="col" className="py-3 pl-4 text-right font-bold">
                              STATUS
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {disbursementRows.map((row, index) => (
                            <tr key={row.tahap} className="hover:bg-slate-50/50">
                              <td className="py-3.5 pr-4">
                                <div className="flex items-center gap-3">
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-600">
                                    {index === 0 ? 'I' : 'II'}
                                  </span>
                                  <span className="text-sm font-semibold text-slate-800">
                                    {row.label}
                                  </span>
                                </div>
                              </td>
                              <td className="whitespace-nowrap py-3.5 px-4 text-right text-sm font-semibold text-slate-700">
                                {formatRupiah(row.jumlah)}
                              </td>
                              <td className="py-3.5 pl-4 text-right">
                                <DisbursementBadge status={row.status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* =================================================
            TAB CONTENT: TAHAPAN
        ================================================== */}
        {activeTab === 'timeline' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <ProgramTimelineTab program={programListItem} />
          </section>
        )}

        {/* =================================================
            TAB CONTENT: PROPOSAL
        ================================================== */}
        {activeTab === 'proposals' && canViewProposals && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 border-b border-slate-100 pb-4">
              <h2 className="text-lg font-bold text-slate-900">
                Daftar Proposal Terlampir
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Proposal yang tercatat dalam program{' '}
                <strong className="text-slate-700">
                  {program.nama_program}
                </strong>
                .
              </p>
            </div>
            <ProgramProposalsTab program={programListItem} />
          </section>
        )}

        {/* =================================================
            MODALS
        ================================================== */}
        {editOpen && (
          <EditProgramModal
            programId={program.id}
            operatorDirektorat={
              user?.role === 'OPERATOR' ? user.operatorDirektorat : null
            }
            onClose={() => setEditOpen(false)}
            onSaved={(message) => notify('success', message)}
            onError={(message) => notify('error', message)}
          />
        )}

        <ConfirmModal
          open={deleteOpen}
          title="Hapus Program?"
          message={
            <>
              Program{' '}
              <strong className="font-bold text-slate-700">
                {program.nama_program}
              </strong>{' '}
              akan diarsipkan dan disembunyikan dari daftar aktif. Data dan
              riwayatnya tetap tersimpan.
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
    </DashboardLayout>
  );
};

export default ProgramDetailPage;
