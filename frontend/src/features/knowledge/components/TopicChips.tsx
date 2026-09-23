import React from 'react';
import type { KnowledgeTopics } from '../../../types/api';

const idleClass = 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50';

/** Pil topik penelitian; klik lagi topik aktif untuk membatalkan. */
export const TopicChips: React.FC<{
  topics?: KnowledgeTopics;
  selected: string | null;
  onSelect: (tag: string | null) => void;
}> = ({ topics, selected, onSelect }) => (
  <div className="mb-6 space-y-2">
    <div className="text-xs font-bold text-slate-500 tracking-wider uppercase">EKSPLORASI BIDANG TOPIK PENELITIAN</div>
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => onSelect(null)}
        className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
          !selected ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' : idleClass
        }`}
      >
        Semua Bidang ({topics?.total ?? 0})
      </button>
      {(topics?.data ?? []).map(({ nama: tag, jumlah: count }) => {
        const isSelected = selected === tag;
        return (
          <button
            key={tag}
            onClick={() => onSelect(isSelected ? null : tag)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              isSelected ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-bold' : idleClass
            }`}
          >
            {tag} <span className="opacity-60 text-[10px] ml-1">({count})</span>
          </button>
        );
      })}
    </div>
  </div>
);
