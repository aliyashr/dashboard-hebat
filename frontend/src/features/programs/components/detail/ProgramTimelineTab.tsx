import React from 'react';
import { ProtectedFileLink } from '../../../../components/ui/ProtectedFileLink';
import {
  AlertCircle,
  Calendar,
  CalendarCheck,
  Download,
  FileCheck,
  FileText,
} from 'lucide-react';

import {
  ErrorState,
  LoadingState,
} from '../../../../components/ui/QueryState';
import { useProgramStages } from '../../../../hooks/queries';
import {
  formatIndoDate,
  todayISO,
} from '../../../../lib/format';
import {
  getStageStatus,
  type StageStatus,
} from '../../../../lib/stageStatus';
import type {
  ProgramListItem,
  ProgramStage,
} from '../../../../types/api';

type TimelineStatus = StageStatus & {
  isCustom: boolean;
};

/* =========================================================
   STATUS VISUAL
========================================================= */

const getDotClass = (status: TimelineStatus) => {
  if (status.isCompleted) {
    return status.isLateCompleted
      ? 'bg-amber-500 text-white'
      : 'bg-emerald-500 text-white';
  }

  if (status.isOverdue) {
    return 'bg-red-500 text-white';
  }

  if (status.isCurrent) {
    return 'bg-blue-600 text-white';
  }

  if (status.isCustom) {
    return 'bg-purple-500 text-white';
  }

  return 'bg-slate-300 text-slate-600';
};

const getCardClass = (status: TimelineStatus) => {
  if (status.isOverdue) {
    return 'border-red-200 bg-red-50/40';
  }

  if (status.isCurrent) {
    return 'border-blue-200 bg-blue-50/40';
  }

  if (status.isCustom) {
    return 'border-purple-200 bg-purple-50/30';
  }

  if (status.isCompleted) {
    return 'border-slate-200 bg-white';
  }

  return 'border-slate-200 bg-slate-50/50';
};

const getBadge = (
  status: TimelineStatus,
): {
  className: string;
  label: string;
} => {
  if (status.isCompleted) {
    return status.isLateCompleted
      ? {
          className:
            'bg-amber-100 text-amber-800',
          label: 'Selesai (Terlambat)',
        }
      : {
          className:
            'bg-emerald-100 text-emerald-800',
          label: 'Selesai',
        };
  }

  if (status.isOverdue) {
    return {
      className:
        'bg-red-100 text-red-800',
      label: 'Overdue',
    };
  }

  if (status.isCurrent) {
    return {
      className:
        'bg-blue-100 text-blue-800',
      label: 'Sedang Berjalan',
    };
  }

  if (status.isCustom) {
    return {
      className:
        'bg-purple-100 text-purple-800',
      label: 'Tahap Tambahan',
    };
  }

  return {
    className:
      'bg-slate-100 text-slate-500',
    label: 'Belum Mulai',
  };
};

/* =========================================================
   KETERANGAN
========================================================= */

const getStageNote = (
  stage: ProgramStage,
  status: TimelineStatus,
) => {
  if (
    status.isLateCompleted &&
    stage.planned_end &&
    stage.actual_end
  ) {
    return `Tahap selesai melewati target ${formatIndoDate(
      stage.planned_end,
    )}.`;
  }

  if (
    stage.is_revised &&
    stage.revision_reason
  ) {
    return `Target direvisi: ${stage.revision_reason}`;
  }

  if (status.isOverdue) {
    return 'Tahap telah melewati target waktu dan belum tercatat selesai.';
  }

  if (status.isCurrent) {
    return 'Tahap sedang berjalan.';
  }

  if (status.isCompleted) {
    return 'Tahap telah selesai.';
  }

  if (status.isCustom) {
    return 'Tahap tambahan yang disisipkan pada rangkaian program.';
  }

  return 'Tahap belum dimulai.';
};

/* =========================================================
   DOCUMENT
========================================================= */

const DocumentColumn: React.FC<{
  stage: ProgramStage;
  isCompleted: boolean;
}> = ({
  stage,
  isCompleted,
}) => {
  const availableDoc =
    isCompleted
      ? stage.attached_document
      : null;

  return (
    <div className="h-[72px] w-full min-w-0 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
      {availableDoc ? (
        <div className="flex h-full min-w-0 w-full items-center justify-between gap-2.5">

          {/* INFO DOKUMEN */}
          <div className="flex min-w-0 flex-1 items-center gap-2">

            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <FileCheck className="h-4 w-4" />
            </div>

            <div className="min-w-0 flex-1">

              {/* Nama file satu baris */}
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  title={availableDoc.file_name}
                  className="min-w-0 flex-1 truncate text-[10px] font-bold text-slate-800"
                >
                  {availableDoc.file_name}
                </span>
              </div>

              <div className="mt-0.5 truncate text-[9px] text-slate-500">
                Diunggah{' '}
                {formatIndoDate(
                  availableDoc.uploaded_at,
                )}
              </div>
            </div>
          </div>

          {/* BUTTON */}
          <ProtectedFileLink
            url={availableDoc.url}
            fileName={availableDoc.file_name}
            aria-label={`Unduh ${availableDoc.file_name}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-700 transition hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5" />

            <span className="hidden xl:inline">
              Unduh
            </span>
          </ProtectedFileLink>
        </div>
      ) : (
        <div className="flex h-full w-full items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />

          <span className="min-w-0 truncate text-[10px] italic leading-relaxed text-slate-400">
            {isCompleted
              ? 'Belum ada dokumen bukti yang dilampirkan oleh Updater'
              : 'Berkas bukti tersedia setelah tahap selesai.'}
          </span>
        </div>
      )}
    </div>
  );
};

/* =========================================================
   SINGLE TIMELINE ITEM
========================================================= */

const TimelineItem: React.FC<{
  stage: ProgramStage;
  today: string;
  isLast: boolean;
}> = ({
  stage,
  today,
  isLast,
}) => {
  const status: TimelineStatus = {
    ...getStageStatus(stage, today),
    isCustom: stage.is_custom,
  };

  const badge = getBadge(status);
  const note = getStageNote(
    stage,
    status,
  );

  return (
    <div className="relative flex gap-3">

      {/* Garis vertikal */}
      {!isLast && (
        <div
          aria-hidden="true"
          className="absolute left-[13px] top-8 bottom-0 w-0.5 bg-slate-200"
        />
      )}

      {/* Dot */}
      <div
        className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ring-4 ring-white ${getDotClass(
          status,
        )}`}
      >
        {status.isCompleted
          ? '✓'
          : stage.stage_no}
      </div>

      {/* Card */}
      <div
        className={`min-w-0 flex-1 rounded-2xl border p-4 transition-colors ${getCardClass(
          status,
        )}`}
      >

        {/* =============================================
            HEADER CARD
        ============================================== */}
        <div className="flex items-start justify-between gap-3">

          {/* Nomor + Judul */}
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-start gap-2">

              {/* Nomor tahap */}
              <span className="mt-0.5 shrink-0 text-[10px] font-bold tabular-nums text-slate-400">
                #{stage.stage_no}
              </span>

              {/* Judul + badge kategori */}
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">

                  <h3 className="min-w-0 break-words text-sm font-extrabold leading-snug text-slate-900 sm:text-base">
                    {stage.stage_name}
                  </h3>

                  {stage.category && (
                    <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-600">
                      {stage.category}
                    </span>
                  )}

                  {stage.is_custom && (
                    <span className="shrink-0 rounded-md bg-purple-100 px-2 py-0.5 text-[9px] font-extrabold text-purple-700">
                      Tahap Tambahan
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* STATUS — UJUNG KANAN */}
          <span
            className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-[9px] font-bold sm:text-[10px] ${badge.className}`}
          >
            {badge.label}
          </span>
        </div>

        {/* =============================================
            BARIS 1:
            TARGET + KETERANGAN
            Keterangan dibuat lebih lebar.
        ============================================== */}
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">

          {/* TARGET */}
          <div className="min-w-0 rounded-xl bg-white/70 p-3">
            <div className="flex items-start gap-2">

              <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />

              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                  Target Rancangan
                </p>

                <p className="mt-1 break-words text-[11px] font-bold text-slate-800">
                  {stage.planned_end
                    ? formatIndoDate(
                        stage.planned_end,
                      )
                    : '-'}
                </p>
              </div>
            </div>
          </div>

          {/* KETERANGAN */}
          <div className="min-w-0 rounded-xl bg-slate-50/80 p-3">
            <div className="flex items-start gap-2">

              <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />

              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                  Keterangan
                </p>

                <p
                  className={`mt-1 break-words text-[10px] leading-relaxed ${
                    status.isOverdue
                      ? 'font-semibold text-red-700'
                      : stage.is_revised &&
                          stage.revision_reason
                        ? 'font-medium text-amber-700'
                        : 'text-slate-600'
                  }`}
                >
                  {note}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* =============================================
            BARIS 2:
            REALISASI + DOKUMEN
        ============================================== */}
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">

          {/* REALISASI */}
          <div className="min-w-0 rounded-xl bg-white/70 p-3">
            <div className="flex items-start gap-2">

              <CalendarCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />

              <div className="min-w-0">
                <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                  Realisasi Selesai
                </p>

                <p
                  className={`mt-1 break-words text-[11px] font-bold ${
                    status.isCompleted
                      ? 'text-emerald-700'
                      : 'text-slate-400'
                  }`}
                >
                  {stage.actual_end
                    ? formatIndoDate(
                        stage.actual_end,
                      )
                    : 'Belum selesai'}
                </p>
              </div>
            </div>
          </div>

          {/* DOKUMEN */}
          <DocumentColumn
            stage={stage}
            isCompleted={
              status.isCompleted
            }
          />
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   MAIN COMPONENT
========================================================= */

export const ProgramTimelineTab: React.FC<{
  program: ProgramListItem;
}> = ({
  program,
}) => {
  const today = todayISO();

  const stagesQuery =
    useProgramStages(
      program.id,
    );

  const stages =
    stagesQuery.data ?? [];

  const completedCount =
    stages.filter(
      (stage) =>
        Boolean(
          stage.actual_end,
        ),
    ).length;

  const progress =
    stages.length > 0
      ? Math.round(
          (completedCount /
            stages.length) *
            100,
        )
      : 0;

  /*
   * 15 tahap:
   * kiri  = 1 - 8
   * kanan = 9 - 15
   *
   * Mobile:
   * satu kolom.
   */
  const splitIndex =
    Math.ceil(
      stages.length / 2,
    );

  const stageColumns = [
    stages.slice(
      0,
      splitIndex,
    ),
    stages.slice(
      splitIndex,
    ),
  ];

  return (
    <div className="space-y-5">

      {/* ===================================================
          HEADER TIMELINE
      ==================================================== */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-end sm:justify-between">

        <div className="min-w-0">
          <h2 className="text-xl font-extrabold text-slate-900 sm:text-xl">
            Tahapan Program
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Monitoring rancangan, realisasi,
            status, dan dokumen bukti setiap
            tahapan program.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="text-right">
            <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              Progress
            </p>

            <p className="text-lg font-extrabold text-blue-600">
              {progress}%
            </p>
          </div>

          <div className="h-8 w-px bg-slate-200" />

          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              Tahapan
            </p>

            <p className="text-sm font-extrabold text-slate-900">
              {completedCount}/
              {stages.length}
            </p>
          </div>
        </div>
      </div>

      {/* ===================================================
          PROGRESS BAR
      ==================================================== */}
      <div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all duration-500"
            style={{
              width: `${progress}%`,
            }}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-3 text-[9px] text-slate-400">
          <span>
            {completedCount} tahapan selesai
          </span>

          <span className="text-right">
            Dari {stages.length} tahapan
          </span>
        </div>
      </div>

      {/* ===================================================
          STATE
      ==================================================== */}
      {stagesQuery.isLoading && (
        <LoadingState
          label="Memuat tahapan program..."
        />
      )}

      {stagesQuery.isError && (
        <ErrorState
          error={stagesQuery.error}
          onRetry={() =>
            stagesQuery.refetch()
          }
        />
      )}

      {/* ===================================================
          TIMELINE 2 KOLOM
      ==================================================== */}
      {!stagesQuery.isLoading &&
        !stagesQuery.isError && (
          <>
            {stages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 py-10 text-center">
                <p className="text-sm font-bold text-slate-700">
                  Belum ada tahapan program
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Data tahapan belum tersedia
                  untuk program ini.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">

                {/* KOLOM KIRI */}
                <div className="space-y-4">
                  {stageColumns[0].map(
                    (stage, index) => (
                      <TimelineItem
                        key={
                          stage.schedule_id
                        }
                        stage={
                          stage
                        }
                        today={
                          today
                        }
                        isLast={
                          index ===
                          stageColumns[0]
                            .length -
                            1
                        }
                      />
                    ),
                  )}
                </div>

                {/* KOLOM KANAN */}
                <div className="space-y-4">
                  {stageColumns[1].map(
                    (stage, index) => (
                      <TimelineItem
                        key={
                          stage.schedule_id
                        }
                        stage={
                          stage
                        }
                        today={
                          today
                        }
                        isLast={
                          index ===
                          stageColumns[1]
                            .length -
                            1
                        }
                      />
                    ),
                  )}
                </div>

              </div>
            )}
          </>
        )}
    </div>
  );
};

export default ProgramTimelineTab;