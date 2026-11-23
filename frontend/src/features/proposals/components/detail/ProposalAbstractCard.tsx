import React from 'react';
import { FileText } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../../lib/format';
import { OUTPUT_BADGE } from '../../../../lib/outputBadge';
import type { ProposalDetail } from '../../../../types/api';

type Info = ProposalDetail['informasi'];

export const ProposalAbstractCard: React.FC<{ info: Info }> = ({ info }) => {
  return (
    <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-3">
      <div className="flex items-center gap-2 text-blue-900 font-extrabold text-xs">
        <FileText className="w-4 h-4 text-blue-600" aria-hidden="true" />
        <span>Ringkasan & Abstrak Penelitian</span>
      </div>
      <p className="text-slate-700 text-xs leading-relaxed">{info.abstrak || '-'}</p>
      {info.luaran.some((l) => l.description) && (
        <div className="mt-2 pt-2 border-t border-blue-200/70 flex flex-wrap items-center gap-2">
          <span className="font-bold text-blue-900 shrink-0">Target Luaran:</span>
          {info.luaran.map((item) => (
            <span key={item.type} className={`rounded border px-2 py-0.5 text-xs font-bold ${OUTPUT_BADGE[item.type] ?? OUTPUT_BADGE.LAINNYA}`}>
              {item.description || OUTPUT_LABELS[item.type]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
