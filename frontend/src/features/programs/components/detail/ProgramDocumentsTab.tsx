import React from 'react';
import { ProtectedFileLink } from '../../../../components/ui/ProtectedFileLink';
import { EmptyState, ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useProgramDocuments } from '../../hooks/useProgramRead';

// Jangan mengirim JWT ke URL eksternal yang tersimpan di metadata dokumen lama.
const safeUpload = (url: string) => /^\/uploads\/[A-Za-z0-9_.-]+$/.test(url) && !url.includes('..');
const STATUS: Record<string, string> = { DRAFTING: 'Sedang disusun', REVIEWED: 'Direviu', ACCEPTED: 'Disetujui' };

export const ProgramDocumentsTab: React.FC<{ programId: string }> = ({ programId }) => {
  const query = useProgramDocuments(programId);
  if (query.isLoading) return <LoadingState label="Memuat dokumen..." />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  const stages = query.data?.stage_documents ?? [];
  const documents = query.data?.program_documents ?? [];
  const availableUrls = new Set(stages.map((document) => document.file_url));
  return <div className="space-y-6">
    <section><h2 className="mb-3 text-base font-extrabold text-slate-900">Dokumen tahap</h2>
      {!stages.length && <EmptyState label="Belum ada dokumen pada tahap yang selesai." />}
      <div className="space-y-3">{stages.map((document) => <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div><p className="text-sm font-bold text-slate-900">{document.stage_no}. {document.stage_name}</p><p className="mt-1 text-xs text-slate-500">{document.file_name}</p></div>
        {safeUpload(document.file_url) && <ProtectedFileLink url={document.file_url} fileName={document.file_name} className="text-sm font-bold text-blue-700 underline">Unduh dokumen</ProtectedFileLink>}
      </div>)}</div>
    </section>
    <section><h2 className="mb-3 text-base font-extrabold text-slate-900">Dokumen program</h2>
      {!documents.length && <EmptyState label="Belum ada dokumen program yang tercatat." />}
      <div className="grid gap-3 sm:grid-cols-3">{documents.map((document) => <div key={document.type} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <h3 className="text-sm font-bold text-slate-900">{document.type}</h3><p className="text-xs text-slate-600">{STATUS[document.status] ?? document.status}</p>
        <time className="block text-xs text-slate-500" dateTime={document.updated_at}>{new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(new Date(document.updated_at))}</time>
        {document.file_url && safeUpload(document.file_url) && availableUrls.has(document.file_url) && <ProtectedFileLink url={document.file_url} fileName={`${document.type}.pdf`} className="text-xs font-bold text-blue-700 underline">Unduh dokumen</ProtectedFileLink>}
      </div>)}</div>
    </section>
  </div>;
};
