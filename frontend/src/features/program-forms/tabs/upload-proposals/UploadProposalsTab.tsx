import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, FileSpreadsheet } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { usePrograms } from '../../../../hooks/queries';
import { useInvalidateDashboard } from '../../../../hooks/useInvalidateDashboard';
import { getErrorMessage } from '../../../../lib/api';
import { uploadProposalExcel } from '../../../../services/admin';
import type { UploadProposalResult } from '../../../../types/api';
import { type Notify, ProgramSelect } from '../../shared';
import { ExcelDropzone } from './ExcelDropzone';
import { downloadProposalTemplate, MAX_EXCEL_MB, parseProposalWorkbook, type PreviewRow } from './excelProposals';
import { ClientErrorsBox, ImportResultBox } from './ImportMessages';
import { ProposalPreviewTable } from './ProposalPreviewTable';
import { AdminBlueHeader } from '../../components/AdminBlueHeader';
import { filterByScope, useAccess } from '../../../../hooks/useAccess';

/**
 * Tab 3: unggah proposal massal dari Excel dengan pratinjau sebelum disimpan.
 * `programId` (opsional): program tujuan dikunci. Daftar program dibatasi cakupan PROPOSAL_UPLOAD.
 */
export const UploadProposalsTab: React.FC<{ notify: Notify; programId?: string }> = ({ notify, programId: lockedProgramId }) => {
  const programsQuery = usePrograms();
  const { scope } = useAccess();
  const programs = filterByScope(programsQuery.data ?? [], scope('proposal_upload'));
  const invalidate = useInvalidateDashboard();

  const [programId, setProgramId] = useState(lockedProgramId ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [clientErrors, setClientErrors] = useState<string[]>([]);
  const [result, setResult] = useState<UploadProposalResult | null>(null);

  useEffect(() => {
    if (!programId && programs.length) setProgramId(programs[0].id);
  }, [programs, programId]);

  const mutation = useMutation({
    mutationFn: () => uploadProposalExcel(programId, file as File),
    onSuccess: async (res) => {
      setResult(res);
      await invalidate();
      const target = programs.find((p) => p.id === programId)?.nama_program ?? 'program';
      const failed = res.jumlahGagal ? `, ${res.jumlahGagal} baris gagal` : '';
      notify(res.jumlahGagal > 0 ? 'error' : 'success', `${res.jumlahDiimpor} proposal tersimpan ke "${target}"${failed}.`);
      setFile(null);
      setPreview([]);
    },
    onError: (err) => notify('error', getErrorMessage(err)),
  });

  const downloadTemplate = () => {
    downloadProposalTemplate();
    notify('success', 'Template Excel berhasil diunduh. Isi lalu unggah kembali.');
  };

  const handleFile = (selected: File | undefined) => {
    setResult(null);
    setClientErrors([]);
    setPreview([]);
    if (!selected) return;
    if (selected.size > MAX_EXCEL_MB * 1024 * 1024) {
      setFile(null);
      setClientErrors([`Ukuran file maksimal ${MAX_EXCEL_MB} MB.`]);
      return;
    }
    setFile(selected);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const { rows, errors } = parseProposalWorkbook(evt.target?.result as ArrayBuffer);
        setClientErrors(errors);
        setPreview(rows);
      } catch (err) {
        setClientErrors([`Gagal membaca file Excel: ${getErrorMessage(err)}`]);
      }
    };
    reader.readAsArrayBuffer(selected);
  };

  if (programsQuery.isLoading) return <LoadingState label="Memuat daftar program..." />;
  if (programsQuery.isError) return <ErrorState error={programsQuery.error} onRetry={() => programsQuery.refetch()} />;

  return (
    <div className="admin-program-form w-full max-w-none space-y-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <AdminBlueHeader
        title={<span className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5 text-white" />Upload Berkas Proposal Massal (Excel .xlsx)</span>}
        description="Unduh template, isi daftar proposal, periksa pratinjau, lalu simpan ke server."
        actions={(
          <button
            onClick={downloadTemplate}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Unduh Template Excel (.xlsx)
          </button>
        )}
      />

      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
        <label className="text-xs font-bold text-slate-800 block">1. Pilih Program Tujuan Proposal:</label>
        {lockedProgramId ? (
          <p className="text-sm font-semibold text-slate-800">
            {programs.find((p) => p.id === programId)?.nama_program ?? 'Program'}
          </p>
        ) : (
          <ProgramSelect programs={programs} value={programId} onChange={setProgramId} />
        )}
      </div>

      <ExcelDropzone fileName={file?.name} onSelect={handleFile} />
      <ClientErrorsBox errors={clientErrors} />
      {result && <ImportResultBox result={result} />}

      {preview.length > 0 && (
        <ProposalPreviewTable
          rows={preview}
          saving={mutation.isPending}
          canSave={!!programId && !!file}
          onSave={() => mutation.mutate()}
        />
      )}
    </div>
  );
};
