import React from 'react';
import { Landmark, User } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../lib/format';
import { OUTPUT_BADGE } from '../../../lib/outputBadge';
import { RESEARCH_CATEGORY_BADGE } from '../../../lib/categoryBadge';
import type { KnowledgeActivity } from '../../../types/api';

export const ResearchCard: React.FC<{ research: KnowledgeActivity; onOpen: () => void }> = ({
  research: r,
  onOpen,
}) => {
  return (
    <div
      onClick={onOpen}
      className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:border-blue-300 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-4 group"
    >
      <div>
        {/* Top Badges */}
        <div className="flex items-center justify-between gap-2">
          <span className={`px-2.5 py-1 rounded-lg font-semibold text-xs truncate max-w-[55%] ${RESEARCH_CATEGORY_BADGE}`}>
            {r.topik}
          </span>
          <div className="flex max-w-[45%] flex-wrap justify-end gap-1">
            {r.luaran.length === 0 && <span className="text-xs text-slate-400">-</span>}
            {r.luaran.map((output) => (
              <span key={output} className={`max-w-full truncate rounded-lg border px-2.5 py-1 text-xs font-semibold ${OUTPUT_BADGE[output] ?? OUTPUT_BADGE.LAINNYA}`}>
                {OUTPUT_LABELS[output] ?? output}
              </span>
            ))}
          </div>
        </div>

        {/* Title & Abstract */}
        <h4 className="mt-3 font-bold text-sm sm:text-base text-slate-900 line-clamp-2 leading-snug group-hover:text-blue-700 transition">
          {r.judul}
        </h4>
        <p className="mt-2 text-xs text-slate-500 line-clamp-3 leading-relaxed">
          {r.abstrak}
        </p>

        {/* Metadata: Author & Institution */}
        <div className="mt-4 space-y-1.5 text-xs text-slate-700">
          <div className="flex items-center gap-2">
            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="line-clamp-1 font-medium">{r.peneliti}</span>
          </div>
          <div className="flex items-center gap-2">
            <Landmark className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="line-clamp-1 font-medium text-slate-700">{r.institusi}</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
        <span className="text-slate-500 line-clamp-1 max-w-[65%]" title={r.program}>
          {r.program}
        </span>
        <span className="text-blue-700 font-bold flex items-center gap-1 shrink-0 group-hover:underline">
          Detail &rarr;
        </span>
      </div>
    </div>
  );
};
