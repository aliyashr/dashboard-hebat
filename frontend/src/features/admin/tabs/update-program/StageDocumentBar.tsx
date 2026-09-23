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
          className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-1.5 hover:bg-emerald-100"
        >
          <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="max-w-[220px] truncate">{doc.file_name}</span>
          <span className="text-[10px] text-emerald-600 font-normal">({formatIndoDate(doc.uploaded_at)})</span>
          <Download className="w-3 h-3" />
        </a>
      ) : (
        <span className="text-[11px] text-slate-400 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
          Belum ada berkas dokumen pendukung
        </span>
      )}
    </div>

    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
      {doc && (
        <button
          type="button"
          onClick={onDelete}
          className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          Hapus
        </button>
      )}
      <label className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm">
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
