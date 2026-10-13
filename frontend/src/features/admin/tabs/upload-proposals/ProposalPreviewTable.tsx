import React from 'react';
import { Save } from 'lucide-react';
import { formatRupiah } from '../../../../lib/format';
import { RESEARCH_CATEGORY_BADGE } from '../../../../lib/categoryBadge';
import type { PreviewRow } from './excelProposals';

const HEADERS = ['Judul Riset & Ringkasan', 'Peneliti', 'Perguruan Tinggi', 'Dana', 'Luaran / Bidang'];

/** Pratinjau baris Excel yang valid + tombol simpan ke server. */
export const ProposalPreviewTable: React.FC<{
  rows: PreviewRow[];
  saving: boolean;
  canSave: boolean;
  onSave: () => void;
}> = ({ rows, saving, canSave, onSave }) => (
  <div className="space-y-3 pt-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-bold text-slate-900">Pratinjau ({rows.length} proposal valid):</span>
      <button
        onClick={onSave}
        disabled={saving || !canSave}
        className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
      >
        <Save className="w-4 h-4" />
        {saving ? 'Mengunggah...' : `Simpan ${rows.length} Proposal ke Sistem`}
      </button>
    </div>

    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm max-h-72 overflow-y-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
          <tr>
            <th className="p-3 w-10 text-center">No</th>
            {HEADERS.map((h) => (
              <th key={h} className="p-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, idx) => (
            <tr key={idx} className="hover:bg-slate-50">
              <td className="p-3 text-center text-slate-400 font-bold">{idx + 1}</td>
              <td className="p-3 font-semibold text-slate-900 max-w-xs">
                <div>{row.judul}</div>
                {row.abstrak && <div className="text-[10px] text-slate-500 line-clamp-1">{row.abstrak}</div>}
              </td>
              <td className="p-3 text-slate-700">{row.peneliti}</td>
              <td className="p-3 text-slate-700 font-medium">{row.pt}</td>
              <td className="p-3 font-bold text-slate-900 whitespace-nowrap">{formatRupiah(row.dana)}</td>
              <td className="p-3 space-y-1">
                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">{row.luaran}</span>
                {row.bidang && <div className={`inline-flex rounded px-2 py-0.5 text-[10px] font-bold ${RESEARCH_CATEGORY_BADGE}`}>{row.bidang}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);
