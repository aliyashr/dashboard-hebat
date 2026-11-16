import React, { useEffect, useRef, useState } from 'react';
import {
  Pencil,
  PlusCircle,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatRupiah } from '../../../../lib/format';
import type { ProgramListItem, ProgramStage } from '../../../../types/api';

const Meta: React.FC<{
  label: string;
  valueClass: string;
  children: React.ReactNode;
}> = ({ label, valueClass, children }) => (
  <span>
    {label}: <strong className={valueClass}>{children}</strong>
  </span>
);

/** Ringkasan program terpilih + tombol edit/hapus + indikator overdue. */
export const SelectedProgramCard: React.FC<{
  program: ProgramListItem;
  stages: ProgramStage[];
  onEdit: () => void;
  onRelease: () => void;
  canRelease: boolean;
  onInsertCustomStage: () => void;
  onDelete: () => void;
  /** PROGRAM_MANAGE untuk direktorat program (edit & hapus). Default true. */
  canManage?: boolean;
}> = ({ program, stages, onEdit, onRelease, canRelease, onInsertCustomStage, onDelete, canManage = true }) => {
  const [actionsOpen, setActionsOpen] = useState(false);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const firstActionRef = useRef<HTMLButtonElement>(null);

  const closeActions = () => {
    setActionsOpen(false);
    editButtonRef.current?.focus();
  };

  useEffect(() => {
    if (!actionsOpen) return;

    firstActionRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeActions();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [actionsOpen]);

  const completedStageCount = stages.filter((stage) => Boolean(stage.actual_end)).length;
  const posisi = stages.length
    ? `${completedStageCount} / ${stages.length}`
    : program.tahap_aktif
      ? `${program.tahapan_selesai} / ${program.total_tahapan}`
      : '-';

  const meta: [string, string, React.ReactNode][] = [
    ['Direktorat', 'text-white', program.direktorat],
    ['Sumber Dana', 'text-white', program.sumber_dana],
    ['Anggaran', 'text-white', formatRupiah(program.total_anggaran)],
    ['Posisi', 'text-white', posisi],
    ['Progress', 'text-white', `${program.progress_percentage}%`],
  ];

  return (
    <div>
      <div className="relative isolate overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-r from-[#17389a] via-[#1d48be] to-[#2557ce] px-5 py-7 text-white shadow-md">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5 blur-xl" />
        <div aria-hidden="true" className="pointer-events-none absolute right-10 top-1/2 h-36 w-36 -translate-y-1/2 rounded-full border border-white/10 bg-white/5" />
        <div className="relative flex flex-wrap items-center gap-x-3 gap-y-1">
          <h4 className="min-w-0 break-words text-lg font-extrabold">
            {program.nama_program}
          </h4>
          <span className={`inline-flex shrink-0 items-center rounded-lg border px-3 py-1 text-xs font-bold ${
            program.is_overdue
              ? 'border-red-200 bg-red-100 text-red-800'
              : 'border-green-200 bg-green-100 text-green-800'
          }`}>
            {program.is_overdue ? 'Overdue' : 'On-Track'}
          </span>
        </div>
        <div className="relative mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-white/90">Status: {program.status}</p>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] text-white/80">
            {meta.map(([label, valueClass, value], i) => (
              <React.Fragment key={label}>
                {i > 0 && <span>•</span>}
                <Meta label={label} valueClass={valueClass}>
                  {value}
                </Meta>
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
            <button
              type="button"
              ref={editButtonRef}
              onClick={() => setActionsOpen(true)}
              aria-haspopup="dialog"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/70 bg-white px-3.5 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50"
            >
              <Pencil className="h-4 w-4" />
              Edit Detail
            </button>
            <button
              type="button"
              onClick={onRelease}
              disabled={!canRelease}
              className={canRelease
                ? 'inline-flex items-center gap-1.5 rounded-lg bg-[#f59e0b] px-4 py-2 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-[#d97706]'
                : 'inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-400'}
            >
              <Upload className="h-4 w-4" />
              Rilis Program
            </button>
        </div>
      </div>
      </div>

      {actionsOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeActions();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="program-actions-title"
            className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 id="program-actions-title" className="text-base font-extrabold text-slate-900">
                Edit Detail Program
              </h3>
              <button
                type="button"
                onClick={closeActions}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 p-4">
              {canManage && (
              <button
                ref={firstActionRef}
                type="button"
                onClick={() => {
                  setActionsOpen(false);
                  onEdit();
                }}
                className="inline-flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-bold text-slate-800 transition hover:bg-slate-50"
              >
                <Pencil className="h-4 w-4 text-blue-700" />
                Edit Detail Program
              </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setActionsOpen(false);
                  onInsertCustomStage();
                }}
                className="inline-flex min-h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-bold text-slate-800 transition hover:bg-slate-50"
              >
                <PlusCircle className="h-4 w-4 text-blue-700" />
                Sisipkan Tahapan Kustom
              </button>
              {canManage && (
              <button
                type="button"
                onClick={() => {
                  setActionsOpen(false);
                  onDelete();
                }}
                className="inline-flex min-h-11 w-full items-center gap-3 rounded-xl border border-red-200 bg-white px-4 py-3 text-left text-sm font-bold text-red-700 transition hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                Hapus Program
              </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
