import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  CheckCircle2,
  Pencil,
  Trash2,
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
  onDelete: () => void;
}> = ({ program, onEdit, onDelete }) => {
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
          <span className="text-[10px] font-bold tracking-wider text-blue-200 uppercase">
            PROGRAM TERPILIH
          </span>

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
        <div className="shrink-0 flex flex-col items-end gap-2 w-full sm:w-auto">
          {program.is_overdue ? (
            <div className="px-3.5 py-2 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <span>Overdue</span>
            </div>
          ) : (
            <div className="px-3.5 py-2 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>Aman (On Track)</span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEdit}
              className="px-3.5 py-2 rounded-xl bg-white border border-blue-300 text-blue-700 hover:bg-blue-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Detail
            </button>

            <button
              type="button"
              onClick={onDelete}
              className="px-3.5 py-2 rounded-xl bg-white border border-red-300 text-red-700 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          </div>
        </div>
      </div>

      {program.is_overdue ? (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-800">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <strong>Peringatan keterlambatan:</strong> ada tahapan yang belum selesai dan sudah
            melewati target. Isi tanggal realisasi atau revisi target dengan alasan yang jelas.
          </div>
        </div>
      ) : (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <strong>Progres terkendali:</strong> tahapan aktif masih dalam batas waktu target.
          </div>
        </div>
      )}
    </div>
  );
};