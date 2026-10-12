import React from 'react';
import type { KnowledgeTopics } from '../../../types/api';
import { RESEARCH_CATEGORY_BADGE } from '../../../lib/categoryBadge';

/** Pil topik penelitian; klik lagi topik aktif untuk membatalkan. */
export const TopicChips: React.FC<{
  topics?: KnowledgeTopics;
  selected: string | null;
  onSelect: (tag: string | null) => void;
}> = ({ topics, selected, onSelect }) => (
  <div className="mb-6">
    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-blue-900 mb-3">
      <span className="h-0.5 w-4 rounded-full bg-amber-400" />
      <span>EKSPLORASI BIDANG TOPIK PENELITIAN</span>
    </div>

    <div className="flex flex-wrap gap-2.5">
      {/* Semua Bidang */}
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`inline-flex items-center rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer shadow-2xs ${
          !selected
            ? 'bg-[#1d4ed8] text-white shadow-sm'
            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
        }`}
      >
        <span>Semua Bidang</span>
        <span
          className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${
            !selected
              ? 'bg-amber-400 text-slate-900'
              : 'bg-blue-50 text-blue-700'
          }`}
        >
          {topics?.total ?? 0}
        </span>
      </button>

      {/* Topics list */}
      {(topics?.data ?? []).map(({ nama: tag, jumlah: count }) => {
        const isSelected = selected === tag;
        return (
          <button
            key={tag}
            type="button"
            onClick={() => onSelect(isSelected ? null : tag)}
            className={`inline-flex items-center rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer shadow-2xs ${
              isSelected
                ? 'border border-[#417fca] bg-[#417fca] font-bold text-white shadow-sm ring-1 ring-[#417fca]/20'
                : `${RESEARCH_CATEGORY_BADGE} hover:bg-[#dceafa]`
            }`}
          >
            <span>{tag}</span>
            <span
              className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                isSelected
                  ? 'bg-amber-400 text-slate-900'
                  : 'bg-blue-50 text-blue-700'
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);
