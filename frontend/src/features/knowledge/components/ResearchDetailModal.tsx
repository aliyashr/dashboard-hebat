import React from 'react';
import { X } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../lib/format';
import { OUTPUT_BADGE } from '../../../lib/outputBadge';
import { RESEARCH_CATEGORY_BADGE } from '../../../lib/categoryBadge';
import type { KnowledgeActivity } from '../../../types/api';

const InfoField: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div>
    <span className="text-slate-400 font-bold block text-[10px]">{label}</span>
    <span className="font-extrabold text-slate-800">{children}</span>
  </div>
);

export const ResearchDetailModal: React.FC<{ research: KnowledgeActivity; onClose: () => void }> = ({ research: r, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
    <div className="bg-white rounded-3xl max-w-xl w-full flex flex-col shadow-2xl overflow-hidden">
      <div className="p-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className={`rounded px-2.5 py-0.5 text-[10px] font-bold ${RESEARCH_CATEGORY_BADGE}`}>{r.topik}</span>
            {r.luaran.map((o) => (
              <span key={o} className={`rounded border px-2.5 py-0.5 text-[10px] font-bold ${OUTPUT_BADGE[o] ?? OUTPUT_BADGE.LAINNYA}`}>
                {OUTPUT_LABELS[o] ?? o}
              </span>
            ))}
          </div>
          <h3 className="text-base font-extrabold text-slate-900 mt-2">{r.judul}</h3>
        </div>
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition shrink-0 ml-3"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-4 text-xs overflow-y-auto max-h-[70vh]">
        <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-1.5">
          <strong className="text-blue-900 font-extrabold text-xs block">Ringkasan & Abstrak Inovasi:</strong>
          <p className="text-slate-700 leading-relaxed">{r.abstrak}</p>
        </div>

        <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <InfoField label="PENELITI UTAMA">{r.peneliti}</InfoField>
          <InfoField label="PERGURUAN TINGGI">
            {r.institusi}
            {r.wilayah !== '-' ? ` (${r.wilayah})` : ''}
          </InfoField>
          <InfoField label="PROGRAM STRATEGIS">{r.program}</InfoField>
          <InfoField label="DIREKTORAT">{r.direktorat}</InfoField>
        </div>
      </div>

      <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
        <button
          onClick={onClose}
          className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition"
        >
          Tutup
        </button>
      </div>
    </div>
  </div>
);
