import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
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
   HELPER
========================================================= */

const InfoItem: React.FC<{
  label: string;
  value: React.ReactNode;
}> = ({
  label,
  value,
}) => (
  <div className="min-w-0">
    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
      {label}
    </p>

    <div className="mt-1 break-words text-sm font-medium leading-relaxed text-slate-800">
      {value}
    </div>
  </div>
);

const ProgramStatusBadge: React.FC<{
  status: string;
}> = ({
  status,
}) => {
  const className =
    status === 'Selesai'
      ? 'bg-emerald-100 text-emerald-700'
      : status === 'Pelaksanaan'
        ? 'bg-amber-100 text-amber-700'
        : 'bg-slate-100 text-slate-600';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {status}
    </span>
  );
};

const DisbursementStatusBadge: React.FC<{
  status: string;
}> = ({
  status,
}) => {
  const normalized =
    status.toLocaleLowerCase('id');

  const className =
    normalized.includes('cair')
      ? 'bg-emerald-50 text-emerald-700'
      : normalized.includes(
            'verifikasi',
          )
        ? 'bg-blue-50 text-blue-700'
        : normalized.includes(
              'dikembalikan',
            )
          ? 'bg-red-50 text-red-700'
          : 'bg-slate-100 text-slate-600';

  return (
    <span
      className={`inline-flex rounded-md px-2.5 py-1 text-[10px] font-bold ${className}`}
    >
      {status}
    </span>
  );
};

const DISBURSEMENT_STAGES: TahapPencairan[] = [
  'TAHAP_1',
  'TAHAP_2',
];

const DISBURSEMENT_LABELS: Record<
  TahapPencairan,
  string
> = {
  TAHAP_1: 'Tahap I',
  TAHAP_2: 'Tahap II',
};

const getProgressPercentage = (
  completed: number,
  total: number,
) => {
  if (total <= 0) return 0;

  return Math.min(
    100,
    Math.round(
      (completed / total) * 100,
    ),
  );
};

const getDisbursementRows = (
  proposals: Array<{
    pencairan: Partial<
      Record<
        TahapPencairan,
        PencairanInfo | null
      >
    >;
  }>,
) => {
  return DISBURSEMENT_STAGES.map(
    (tahap) => {
      const items = proposals
        .map(
          (proposal) =>
            proposal.pencairan?.[tahap],
        )
        .filter(
          (
            item,
          ): item is PencairanInfo =>
            Boolean(item),
        );

      const jumlah = items.reduce(
        (total, item) =>
          total +
          Number(item.jumlah || 0),
        0,
      );

      const cairCount = items.filter(
        (item) => isCair(item.status),
      ).length;

      let status =
        'Belum diajukan';

      if (items.length === 0) {
        status = 'Belum diajukan';
      } else if (
        cairCount === proposals.length &&
        proposals.length > 0
      ) {
        status = 'Dicairkan';
      } else if (cairCount > 0) {
        status = 'Sebagian dicairkan';
      } else {
        const latest =
          items[items.length - 1];

        status =
          PENCAIRAN_LABELS[
            latest.status
          ] ?? latest.status;
      }

      return {
        tahap,
        label:
          DISBURSEMENT_LABELS[tahap],
        jumlah,
        status,
      };
    },
  );
};

/* =========================================================
   PAGE
========================================================= */

export const ProgramDetailPage: React.FC = () => {
  const navigate = useNavigate();

  const { id } =
    useParams<{ id: string }>();

  const { user } = useAuth();

  const {
    notification,
    notify,
    dismiss,
  } = useNotification();

  const archiveMutation =
    useArchiveProgram();

  const [
    activeTab,
    setActiveTab,
  ] = useState<ProgramDetailTab>(
    'information',
  );

  const [
    editOpen,
    setEditOpen,
  ] = useState(false);

  const [
    deleteOpen,
    setDeleteOpen,
  ] = useState(false);

  const [
    releaseOpen,
    setReleaseOpen,
  ] = useState(false);

  /* =======================================================
     QUERY
  ======================================================== */

  const detailQuery =
    useProgramDetail(id);

  const stagesQuery =
    useProgramStages(id);

  const proposalsQuery =
    useProposals(
      {
        program_id: id ?? '',
        page: 1,
        limit: 100,
      },
      {
        enabled: Boolean(id),
      },
    );

  const proposalSummaryQuery =
    useProposalSummary({
      program_id: id ?? '',
    });

  const program =
    detailQuery.data;

  const stages =
    stagesQuery.data ?? [];

  const proposals =
    proposalsQuery.data?.data ?? [];

  /* =======================================================
     PERMISSION
  ======================================================== */

  const canEdit =
    user?.role === 'UPDATER' ||
    user?.role === 'OPERATOR';

  const canViewProposals =
    user?.role !== 'OPERATOR';

  /* =======================================================
     STAGE SUMMARY
  ======================================================== */

  const completedStages =
    useMemo(
      () =>
        stages.filter(
          (stage) =>
            Boolean(
              stage.actual_end,
            ),
        ).length,
      [stages],
    );

  const currentStage =
    useMemo(
      () =>
        stages.find(
          (stage) =>
            stage.is_current,
        ) ?? null,
      [stages],
    );

  const progressPercentage =
    getProgressPercentage(
      completedStages,
      stages.length,
    );

  /*
   * Syarat rilis sama dengan logic
   * pada UpdateProgramTab yang sekarang:
   *
   * Tahap 7 selesai ATAU
   * Tahap 8 sedang berjalan.
   */
  const releaseStage =
    stages.find(
      (stage) =>
        stage.stage_no === 7 &&
        stage.stage_name ===
          'SK Dirjen Penetapan Juknis',
    );

  const callForProposalStage =
    stages.find(
      (stage) =>
        stage.stage_no === 8 &&
        stage.stage_name ===
          'Call for Proposal',
    );

  const canReleaseProgram =
    Boolean(
      releaseStage?.actual_end,
    ) ||
    Boolean(
      callForProposalStage?.is_current,
    );

  /* =======================================================
     FINANCIAL SUMMARY
  ======================================================== */

  const totalDanaDisetujui =
    proposalSummaryQuery.data
      ?.keuangan
      ?.total_dana_disetujui ??
    program?.total_dana_proposal ??
    0;

  const totalDanaCair =
    proposalSummaryQuery.data
      ?.keuangan
      ?.total_dana_cair ??
    0;

  const persentaseCair =
    proposalSummaryQuery.data
      ?.keuangan
      ?.persentase_cair ??
    (
      totalDanaDisetujui > 0
        ? Number(
            (
              (totalDanaCair /
                totalDanaDisetujui) *
              100
            ).toFixed(1),
          )
        : 0
    );

  const disbursementRows =
    useMemo(
      () =>
        getDisbursementRows(
          proposals.map(
            (proposal) => ({
              pencairan:
                proposal.pencairan,
            }),
          ),
        ),
      [proposals],
    );

  /* =======================================================
     ADAPTER
  ======================================================== */

  const programListItem =
    useMemo<ProgramListItem | null>(
      () => {
        if (!program) {
          return null;
        }

        return {
          id: program.id,

          nama_program:
            program.nama_program,

          direktorat:
            program.direktorat,

          sumber_dana:
            program.sumber_dana,

          status:
            program.status,

          progress_percentage:
            progressPercentage,

          is_overdue:
            stages.some(
              (stage) =>
                stage.is_overdue,
            ),

          tahun_pelaksanaan:
            program.tahun_pelaksanaan,

          total_anggaran:
            program.total_anggaran,

          total_proposal_count:
            program.total_proposal_count,

          deskripsi:
            program.deskripsi,

          total_tahapan:
            stages.length,

          tahapan_selesai:
            completedStages,

          tahap_aktif:
            currentStage
              ? {
                  nomor:
                    currentStage.stage_no,
                  nama:
                    currentStage.stage_name,
                }
              : null,
        };
      },
      [
        program,
        stages,
        progressPercentage,
        completedStages,
        currentStage,
      ],
    );

  /* =======================================================
     ACTION
  ======================================================== */

  const handleBack = () => {
    navigate('/programs');
  };

  const handleArchive = () => {
    if (!program) {
      return;
    }

    archiveMutation.mutate(
      program.id,
      {
        onSuccess: () => {
          setDeleteOpen(false);

          /*
           * Program sudah diarsipkan di backend.
           * Kembali ke direktori agar data terbaru
           * langsung terlihat.
           */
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
      },
    );
  };

  const handleMockRelease = () => {
    setReleaseOpen(false);

    notify(
      'success',
      'Program berhasil dirilis',
    );
  };

  if (!id) {
    return (
      <DashboardLayout>
        <div className="mx-auto w-full max-w-[1200px]">
          <ErrorState
            error={
              new Error(
                'ID program tidak ditemukan pada URL.',
              )
            }
            onRetry={handleBack}
          />
        </div>
      </DashboardLayout>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <DashboardLayout>
        <div className="mx-auto w-full max-w-[1200px]">
          <LoadingState
            label="Memuat detail program..."
          />
        </div>
      </DashboardLayout>
    );
  }

  if (
    detailQuery.isError ||
    !program ||
    !programListItem
  ) {
    return (
      <DashboardLayout>
        <div className="mx-auto w-full max-w-[1200px]">
          <ErrorState
            error={
              detailQuery.error ??
              new Error(
                'Data program tidak ditemukan.',
              )
            }
            onRetry={() =>
              detailQuery.refetch()
            }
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

      {notification && (
        <AdminNotification
          notification={notification}
          onDismiss={dismiss}
        />
      )}

      <div className="mx-auto w-full max-w-[1200px]">

        {/* =================================================
            HEADER
        ================================================== */}
        <header className="mb-4 sm:mb-5">

          <div className="flex flex-col gap-4">

            {/* BACK + TITLE */}
            <div className="flex min-w-0 items-start gap-3">

              <button
                type="button"
                onClick={handleBack}
                aria-label="Kembali ke daftar program"
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-900 transition hover:bg-slate-100"
              >
                <ArrowLeft
                  className="h-7 w-7"
                  strokeWidth={2.7}
                />
              </button>

              <div className="min-w-0 flex-1">

                {/* META */}
                <div className="mb-2 flex flex-wrap items-center gap-1.5">

                  <ProgramStatusBadge
                    status={
                      program.status
                    }
                  />

                  <span className="inline-flex items-center rounded-full bg-blue-700 px-2.5 py-1 text-[10px] font-bold text-white">
                    {program.direktorat}
                  </span>

                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700">
                    {program.sumber_dana}
                  </span>

                  <span className="text-[11px] font-semibold text-slate-400">
                    TA{' '}
                    {
                      program.tahun_pelaksanaan
                    }
                  </span>
                </div>

                <h1 className="max-w-5xl break-words text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-3xl">
                  {
                    program.nama_program
                  }
                </h1>

                {program.deskripsi && (
                  <p className="mt-1.5 max-w-4xl break-words text-xs leading-relaxed text-slate-500">
                    {
                      program.deskripsi
                    }
                  </p>
                )}
              </div>
            </div>

            {/* ACTIONS */}
            {(canEdit ||
              canReleaseProgram) && (
              <div className="ml-12 flex flex-wrap items-center gap-2 sm:ml-12">

                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setEditOpen(true)
                      }
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Detail
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setDeleteOpen(true)
                      }
                      className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </>
                )}

                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      setReleaseOpen(true)
                    }
                    disabled={
                      !canReleaseProgram
                    }
                    className={
                      canReleaseProgram
                        ? 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#00d900] bg-[#39d573] px-3.5 py-2 text-xs font-bold text-slate-900 shadow-sm transition hover:bg-[#2fc466] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500'
                        : 'inline-flex min-h-9 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-400'
                    }
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Rilis Program
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        {/* =================================================
            TAB NAVIGATION
        ================================================== */}
        <div className="border-b border-slate-200">

          <div className="flex gap-5 overflow-x-auto sm:gap-6">

            {/* INFORMASI */}
            <button
              type="button"
              onClick={() =>
                setActiveTab(
                  'information',
                )
              }
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-2 pb-3 pt-1 text-xs font-bold transition ${
                activeTab ===
                'information'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Info className="h-4 w-4" />
              Informasi
            </button>

            {/* TAHAPAN */}
            <button
              type="button"
              onClick={() =>
                setActiveTab(
                  'timeline',
                )
              }
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-2 pb-3 pt-1 text-xs font-bold transition ${
                activeTab ===
                'timeline'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Clock className="h-4 w-4" />
              Tahapan ({stages.length})
            </button>

            {/* PROPOSAL */}
            {canViewProposals && (
              <button
                type="button"
                onClick={() =>
                  setActiveTab(
                    'proposals',
                  )
                }
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-2 pb-3 pt-1 text-xs font-bold transition ${
                  activeTab ===
                  'proposals'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Wallet className="h-4 w-4" />
                Proposal (
                {
                  program.total_proposal_count
                }
                )
              </button>
            )}
          </div>
        </div>

        {/* =================================================
            PAGE CONTENT
        ================================================== */}
        <main className="mt-4 pb-8 sm:mt-5">

          {/* =================================================
              INFORMASI
          ================================================== */}
          {activeTab ===
            'information' && (
            <div className="space-y-4">

              {/* DETAIL PROGRAM */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="grid grid-cols-1 gap-x-10 gap-y-5 sm:grid-cols-2">

                  <InfoItem
                    label="Nama Program"
                    value={
                      program.nama_program
                    }
                  />

                  <InfoItem
                    label="Direktorat"
                    value={
                      program.direktorat
                    }
                  />

                  <InfoItem
                    label="Sumber Dana"
                    value={
                      program.sumber_dana
                    }
                  />

                  <InfoItem
                    label="Status"
                    value={
                      <ProgramStatusBadge
                        status={
                          program.status
                        }
                      />
                    }
                  />

                  <InfoItem
                    label="Tahun Pelaksanaan"
                    value={
                      program.tahun_pelaksanaan
                    }
                  />

                  <InfoItem
                    label="Total Proposal"
                    value={`${program.total_proposal_count} proposal`}
                  />

                  <div className="sm:col-span-2">
                    <InfoItem
                      label="Deskripsi"
                      value={
                        program.deskripsi ||
                        '-'
                      }
                    />
                  </div>
                </div>
              </section>

              {/* KEUANGAN */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
                    Total Anggaran
                  </p>

                  <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                    {formatRupiah(
                      program.total_anggaran,
                    )}
                  </p>

                  {program.pagu !==
                    null && (
                    <p className="mt-1 text-[10px] text-slate-400">
                      Pagu:{' '}
                      {formatRupiah(
                        program.pagu,
                      )}
                    </p>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
                    Total Dana Proposal
                  </p>

                  <p className="mt-1 text-2xl font-extrabold tracking-tight text-blue-600 sm:text-3xl">
                    {formatRupiah(
                      totalDanaDisetujui,
                    )}
                  </p>

                  <p className="mt-1 text-[10px] text-slate-400">
                    {
                      program.total_proposal_count
                    }{' '}
                    proposal terlampir
                  </p>
                </section>
              </div>

              {/* PENCAIRAN */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

                <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-blue-600" />

                    <h2 className="text-sm font-bold text-slate-900">
                      Status Pencairan
                    </h2>
                  </div>

                  <p className="mt-1 text-[10px] text-slate-400">
                    Ringkasan pencairan dana proposal pada program ini.
                  </p>
                </div>

                {proposalsQuery.isLoading ? (
                  <div className="p-5 sm:p-6">
                    <LoadingState
                      label="Memuat status pencairan..."
                    />
                  </div>
                ) : proposalsQuery.isError ? (
                  <div className="p-5 sm:p-6">
                    <ErrorState
                      error={
                        proposalsQuery.error
                      }
                      onRetry={() =>
                        proposalsQuery.refetch()
                      }
                    />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px]">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Tahap
                          </th>

                          <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Jumlah Cair
                          </th>

                          <th className="px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Status
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {disbursementRows.map(
                          (row) => (
                            <tr
                              key={
                                row.tahap
                              }
                              className="border-b border-slate-100 last:border-0"
                            >
                              <td className="px-5 py-4 text-xs font-bold text-slate-800">
                                {
                                  row.label
                                }
                              </td>

                              <td className="px-5 py-4 text-xs font-medium text-slate-700">
                                {formatRupiah(
                                  row.jumlah,
                                )}
                              </td>

                              <td className="px-5 py-4">
                                <DisbursementStatusBadge
                                  status={
                                    row.status
                                  }
                                />
                              </td>
                            </tr>
                          ),
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* PROGRESS */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
                      Progress Tahapan
                    </p>

                    <p className="mt-1 text-lg font-extrabold text-slate-900">
                      {
                        completedStages
                      }{' '}
                      dari{' '}
                      {
                        stages.length
                      }{' '}
                      tahapan selesai
                    </p>
                  </div>

                  <span className="text-xl font-extrabold text-blue-600">
                    {
                      progressPercentage
                    }
                    %
                  </span>
                </div>

                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-500"
                    style={{
                      width: `${progressPercentage}%`,
                    }}
                  />
                </div>

                <div className="mt-2 flex flex-col gap-1 text-[10px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    {currentStage
                      ? `Sedang berjalan: ${currentStage.stage_name}`
                      : 'Tidak ada tahap aktif'}
                  </span>

                  <span>
                    Total dana cair:{' '}
                    <strong className="text-slate-600">
                      {formatRupiah(
                        totalDanaCair,
                      )}
                    </strong>{' '}
                    ({persentaseCair}%)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setActiveTab(
                      'timeline',
                    )
                  }
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Lihat Tahapan
                </button>
              </section>
            </div>
          )}

          {/* =================================================
              TAHAPAN
          ================================================== */}
          {activeTab ===
            'timeline' && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <ProgramTimelineTab
                program={
                  programListItem
                }
              />
            </section>
          )}

          {/* =================================================
              PROPOSAL
          ================================================== */}
          {activeTab ===
            'proposals' &&
            canViewProposals && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">

              <div className="mb-4 border-b border-slate-100 pb-4">
                <h2 className="text-base font-extrabold text-slate-900">
                  Daftar Proposal Terlampir
                </h2>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Proposal yang tercatat dalam program{' '}
                  <strong className="text-slate-700">
                    {
                      program.nama_program
                    }
                  </strong>
                  .
                </p>
              </div>

              <ProgramProposalsTab
                program={
                  programListItem
                }
              />
            </section>
          )}
        </main>
      </div>

      {/* =====================================================
          EDIT PROGRAM
      ====================================================== */}
      {editOpen && (
        <EditProgramModal
          programId={program.id}
          operatorDirektorat={
            user?.role === 'OPERATOR'
              ? user.operatorDirektorat
              : null
          }
          onClose={() =>
            setEditOpen(false)
          }
          onSaved={(message) =>
            notify(
              'success',
              message,
            )
          }
          onError={(message) =>
            notify(
              'error',
              message,
            )
          }
        />
      )}

      {/* =====================================================
          DELETE CONFIRMATION
      ====================================================== */}
      <ConfirmModal
        open={deleteOpen}
        title="Hapus Program?"
        message={
          <>
            Program{' '}
            <strong className="font-bold text-slate-700">
              {program.nama_program}
            </strong>{' '}
            akan diarsipkan dan
            disembunyikan dari daftar
            aktif. Data dan riwayatnya
            tetap tersimpan.
          </>
        }
        confirmLabel="Hapus Program"
        onConfirm={handleArchive}
        onCancel={() =>
          setDeleteOpen(false)
        }
        busy={
          archiveMutation.isPending
        }
      />

      {/* =====================================================
          RELEASE CONFIRMATION
      ====================================================== */}
      <ConfirmModal
        open={releaseOpen}
        title="Rilis Program ke Website Publik?"
        message={
          <>
            Program yang sudah dirilis
            dapat dilihat dan diakses
            oleh publik.
          </>
        }
        confirmLabel="Rilis"
        onConfirm={
          handleMockRelease
        }
        onCancel={() =>
          setReleaseOpen(false)
        }
      />
    </DashboardLayout>
  );
};

export default ProgramDetailPage;