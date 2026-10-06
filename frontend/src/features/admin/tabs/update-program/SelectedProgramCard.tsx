import React, { useEffect, useRef, useState } from 'react';
import {
  Pencil,
  PlusCircle,
  Trash2,
  X,
} from 'lucide-react';
import { formatRupiah } from '../../../../lib/format';
import type { ProgramListItem } from '../../../../types/api';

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
  onEdit: () => void;
  onInsertCustomStage: () => void;
  onDelete: () => void;
}> = ({ program, onEdit, onInsertCustomStage, onDelete }) => {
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

  const posisi = program.tahap_aktif
    ? `Tahap ${program.tahap_aktif.nomor} / ${program.total_tahapan}`
    : '-';

  const meta: [string, string, React.ReactNode][] = [
    ['Direktorat', 'text-blue-200', program.direktorat],
    ['Sumber Dana', 'text-blue-200', program.sumber_dana],
    ['Anggaran', 'text-blue-200', formatRupiah(program.total_anggaran)],
    ['Posisi', 'text-blue-200', posisi],
    ['Progress', 'text-blue-200', `${program.progress_percentage}%`],
    ['Status', 'text-blue-200', program.status],
  ];

  return (
    <div className="space-y-3">
      <div className= "rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-900/95 via-blue-800/90 to-blue-700/85 px-5 py-4 text-white shadow-sm2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-extrabold text-l text-white">
            {program.nama_program}
          </h4>

          <div className="text-xs text-white flex flex-wrap items-center gap-3 mt-1">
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

        {/* Area kanan: status di atas, tombol aksi di bawah */}
        <div className="flex w-full shrink-0 flex-col items-stretch sm:w-auto sm:items-end">
          <button
            type="button"
            ref={editButtonRef}
            onClick={() => setActionsOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-blue-300 bg-white px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-50 cursor-pointer sm:w-auto"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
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
                Aksi Program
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
                Edit Detail
              </button>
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
};