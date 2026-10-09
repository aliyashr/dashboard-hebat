import React from 'react';

export interface AdminTab<T extends string> {
  id: T;
  label: string;
  icon?: React.ElementType;
}

export function AdminTabNav<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: AdminTab<T>[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2.5 border-b border-slate-200 pb-4 mb-6">
      {tabs.map(({ id, label }, index) => {
        const isActive = active === id;
        const cleanLabel = label.replace(/^\d+[\.\)]\s*/, '');
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2.5 cursor-pointer shadow-xs ${
              isActive
                ? 'bg-[#1d4ed8] text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                isActive
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-blue-50 text-blue-700'
              }`}
            >
              {index + 1}
            </span>
            <span>{cleanLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
