import React from 'react';
import { ProtectedFileLink } from '../../../../components/ui/ProtectedFileLink';
import { AlertCircle, Download, FileCheck } from 'lucide-react';
import { formatIndoDate } from '../../../../lib/format';
import type { ProgramStage } from '../../../../types/api';

/** Bagian bawah kartu tahapan: info berkas bukti + tombol unduh. */
export const StageDocumentInfo: React.FC<{ doc: ProgramStage['attached_document']; isCompleted: boolean }> = ({
  doc,
  isCompleted,
}) => {
  const availableDoc = isCompleted ? doc : null;

  return (
    <div className="mt-3 flex min-w-0 flex-col gap-2.5 rounded-xl border-t border-slate-100 bg-slate-50/70 p-3 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-2">
        {availableDoc ? (
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <FileCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-bold text-slate-800">
                <span className="min-w-0 break-all">{availableDoc.file_name}</span>
                <span className="shrink-0 rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                  ✓ Berkas Tersedia
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500">Diunggah {formatIndoDate(availableDoc.uploaded_at)}</div>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-2 text-xs italic text-slate-400">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
            <span className="break-words">
              {isCompleted ? 'Belum ada dokumen bukti yang dilampirkan oleh Updater' : 'Berkas bukti tersedia setelah tahap selesai.'}
            </span>
          </div>
        )}
      </div>

      {availableDoc && (
        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
          <ProtectedFileLink
            url={availableDoc.url}
            fileName={availableDoc.file_name}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh
          </ProtectedFileLink>
        </div>
      )}
    </div>
  );
};
