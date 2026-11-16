import React, { useState } from 'react';
import { ProtectedFileLink } from '../../../../components/ui/ProtectedFileLink';
import { AlertCircle, Download, FileText, FileUp, Trash2, X } from 'lucide-react';
import { formatIndoDate } from '../../../../lib/format';
import type { ProgramStage } from '../../../../types/api';

const ACCEPTED_FILES = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.zip';

/** Baris berkas bukti tahapan: tautan unduh, hapus, dan unggah/ganti. */
export const StageDocumentBar: React.FC<{
  doc: ProgramStage['attached_document'];
  onUpload: (file: File | undefined) => void;
  onDelete: () => void;
}> = ({ doc, onUpload, onDelete }) => {
  const [editOpen, setEditOpen] = useState(false);

  const selectReplacement = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setEditOpen(false);
    onUpload(file);
  };

  return (
    <>
      <div className="mt-3 flex flex-col justify-between gap-3 rounded-xl border-t border-slate-100 bg-slate-50/70 p-3 pt-3 text-xs sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-2">
          {doc ? (
            <ProtectedFileLink
              url={doc.url}
              fileName={doc.file_name}
              className="flex min-w-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span className="max-w-[220px] truncate">{doc.file_name}</span>
              <span className="shrink-0 text-[10px] font-normal text-slate-500">({formatIndoDate(doc.uploaded_at)})</span>
              <Download className="h-3 w-3 shrink-0" />
            </ProtectedFileLink>
          ) : (
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
              Belum ada berkas dokumen pendukung
            </span>
          )}
        </div>

        {doc ? (
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-800"
          >
            <FileUp className="h-3.5 w-3.5" />
            Edit Berkas
          </button>
        ) : (
          <label className="inline-flex min-h-9 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-blue-600 bg-blue-600 px-3 py-1.5 text-center text-[11px] font-bold text-white shadow-sm transition hover:bg-blue-700 sm:flex-none">
            <FileUp className="h-3.5 w-3.5" />
            <span>Upload Berkas Bukti</span>
            <input type="file" className="hidden" accept={ACCEPTED_FILES} onChange={selectReplacement} />
          </label>
        )}
      </div>

      {editOpen && doc && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-stage-document-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setEditOpen(false);
          }}
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 p-5">
              <div className="min-w-0">
                <h3 id="edit-stage-document-title" className="text-base font-extrabold text-slate-900">
                  Edit Berkas Bukti
                </h3>
                <p className="mt-1 truncate text-xs text-slate-500">{doc.file_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Tutup"
                className="ml-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 p-4">
              <button
                type="button"
                onClick={() => {
                  setEditOpen(false);
                  onDelete();
                }}
                className="inline-flex min-h-11 w-full items-center gap-3 rounded-xl border border-red-200 bg-white px-4 py-3 text-left text-sm font-bold text-red-700 transition hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                Hapus Berkas
              </button>
              <label className="inline-flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-bold text-slate-800 transition hover:bg-slate-50">
                <FileUp className="h-4 w-4 text-blue-700" />
                Pilih File Baru
                <input type="file" className="hidden" accept={ACCEPTED_FILES} onChange={selectReplacement} />
              </label>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
