import React from 'react';
import { Sparkles } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../../lib/format';
import type { ProposalDetail } from '../../../../types/api';

type Info = ProposalDetail['informasi'];

export const ProposalAbstractCard: React.FC<{ info: Info }> = ({ info }) => {
  const targetLuaran = info.luaran
    .map((l) => l.description || OUTPUT_LABELS[l.type])
    .filter(Boolean)
    .join('; ');

  return (
    <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2">
      <div className="flex items-center gap-2 text-blue-900 font-extrabold text-xs">
        <Sparkles className="w-4 h-4 text-blue-600" />
        <span>Ringkasan & Abstrak Penelitian</span>
      </div>
      <p className="text-slate-700 text-xs leading-relaxed">{info.abstrak || '-'}</p>
      {info.luaran.some((l) => l.description) && (
        <div className="mt-2 pt-2 border-t border-blue-200/70 flex items-start gap-2">
          <span className="font-bold text-blue-900 shrink-0">Target Luaran:</span>
          <span className="text-blue-800 font-medium">{targetLuaran}</span>
        </div>
      )}
    </div>
  );
};
