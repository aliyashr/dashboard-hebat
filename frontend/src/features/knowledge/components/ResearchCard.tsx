import React from 'react';
import { Building2, User } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../lib/format';
import type { KnowledgeActivity } from '../../../types/api';

export const ResearchCard: React.FC<{ research: KnowledgeActivity; onOpen: () => void }> = ({ research: r, onOpen }) => (
  <div
    onClick={onOpen}
    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-blue-400 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-4 group"
  >
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-xs sm:text-sm border border-blue-200">{r.topik}</span>
        <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-bold text-xs sm:text-sm border border-purple-200">
          {r.luaran.map((o) => OUTPUT_LABELS[o] ?? o).join(', ') || '-'}
        </span>
      </div>

      <h4 className="font-bold text-sm sm:text-base text-slate-900 line-clamp-2 group-hover:text-blue-700 transition">{r.judul}</h4>
      <p className="text-slate-500 text-xs sm:text-sm line-clamp-2 leading-relaxed">{r.abstrak}</p>

      <div className="space-y-1 text-xs sm:text-sm text-slate-500 pt-1">
        <div className="flex items-center gap-1.5">
          <User className="w-3 h-3 text-slate-400 shrink-0" />
          <span className="line-clamp-1 font-medium">{r.peneliti}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
          <span className="line-clamp-1 font-medium text-slate-700">{r.institusi}</span>
        </div>
      </div>
    </div>

    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs sm:text-sm">
      <span className="text-slate-400 line-clamp-1">{r.program}</span>
      <span className="text-blue-600 font-bold flex items-center gap-1 shrink-0">Detail &rarr;</span>
    </div>
  </div>
);
