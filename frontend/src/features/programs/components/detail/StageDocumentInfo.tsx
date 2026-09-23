import React from 'react';
import { AlertCircle, Download, FileCheck } from 'lucide-react';
import { formatIndoDate } from '../../../../lib/format';
import type { ProgramStage } from '../../../../types/api';

/** Bagian bawah kartu tahapan: info berkas bukti + tombol unduh. */
export const StageDocumentInfo: React.FC<{ doc: ProgramStage['attached_document'] }> = ({ doc }) => (
  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50/70 p-3 rounded-xl">
    <div className="flex items-center gap-2">
      {doc ? (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <FileCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <span>{doc.file_name}</span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">
                ✓ Berkas Tersedia
              </span>
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Diunggah {formatIndoDate(doc.uploaded_at)}</div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-slate-400 text-xs italic">
          <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Belum ada dokumen bukti yang dilampirkan oleh Updater</span>
        </div>
      )}
    </div>

    {doc && (
      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <a
          href={doc.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold border border-slate-200 transition"
        >
          <Download className="w-3.5 h-3.5" />
          Unduh
        </a>
      </div>
    )}
  </div>
);
