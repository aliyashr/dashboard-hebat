import React from 'react';
import { AlertCircle, Download, FileText, FileUp, Trash2 } from 'lucide-react';
import { formatIndoDate } from '../../../../lib/format';
import type { ProgramStage } from '../../../../types/api';

const ACCEPTED_FILES = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.zip';

/** Baris berkas bukti tahapan: tautan unduh, hapus, dan unggah/ganti. */
export const StageDocumentBar: React.FC<{
  doc: ProgramStage['attached_document'];
  onUpload: (file: File | undefined) => void;
  onDelete: () => void;
}> = ({ doc, onUpload, onDelete }) => (
  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs bg-slate-50/70 p-3 rounded-xl">
    <div className="flex items-center gap-2">
      {doc ? (
        <a
          href={doc.url}
          target="_blank"
          rel="noreferrer"
          className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1.5 hover:bg-slate-200"
        >
          <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="max-w-[220px] truncate">{doc.file_name}</span>
          <span className="text-[10px] text-slate-500 font-normal">({formatIndoDate(doc.uploaded_at)})</span>
          <Download className="w-3 h-3" />
        </a>
      ) : (
        <span className="text-[11px] text-slate-400 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
          Belum ada berkas dokumen pendukung
        </span>
      )}
    </div>

    <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto sm:self-center">
      {doc && (
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-600 transition hover:bg-red-100 cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          Hapus
        </button>
      )}
      <label className={`inline-flex min-h-9 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-center text-[11px] font-bold shadow-sm transition sm:flex-none ${doc ? 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-800' : 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'}`}>
        <FileUp className="w-3.5 h-3.5" />
        <span>{doc ? 'Ganti Berkas' : 'Upload Berkas Bukti'}</span>
        <input
          type="file"
          className="hidden"
          accept={ACCEPTED_FILES}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            onUpload(file);
          }}
        />
      </label>
    </div>
  </div>
);
