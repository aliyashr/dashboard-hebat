import React from 'react';
import { FileUp } from 'lucide-react';
import { MAX_EXCEL_MB } from './excelProposals';

export const ExcelDropzone: React.FC<{ fileName?: string; onSelect: (file: File | undefined) => void }> = ({
  fileName,
  onSelect,
}) => (
  <div className="space-y-2">
    <label className="text-xs font-bold text-slate-800 block">2. Unggah File Excel Berisi Proposal (.xlsx):</label>
    <div className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-3xl p-8 text-center bg-slate-50/50 hover:bg-blue-50/20 transition flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
        <FileUp className="w-6 h-6" />
      </div>
      <div>
        <p className="text-xs font-bold text-slate-800">
          {fileName ? `File terpilih: ${fileName}` : 'Pilih berkas Excel (.xlsx / .xls)'}
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Kolom wajib: nama_perguruan_tinggi, judul_riset, nama_peneliti. Maksimal {MAX_EXCEL_MB} MB.
        </p>
      </div>
      <label className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer shadow-sm">
        Pilih Berkas Excel
        <input
          type="file"
          accept=".xlsx,.xls"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            onSelect(file);
          }}
          className="hidden"
        />
      </label>
    </div>
  </div>
);
