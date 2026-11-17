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
    <div className="mb-6 flex flex-wrap gap-2">
      {tabs.map(({ id, label }, index) => {
        const isActive = active === id;
        const cleanLabel = label.replace(/^\d+[\.\)]\s*/, '');
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={isActive}
            className={`flex cursor-pointer items-center gap-2.5 rounded-full px-4 py-2.5 text-sm transition ${
              isActive
                ? 'bg-[#0b2447] font-semibold text-white shadow'
                : 'bg-white font-medium text-slate-700 shadow-sm hover:bg-slate-50'
            }`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                isActive
                  ? 'bg-white/20 text-white'
                  : 'bg-[#eef3fb] text-[#0b2447]'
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
