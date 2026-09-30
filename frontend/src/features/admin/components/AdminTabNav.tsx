import React from 'react';

export interface AdminTab<T extends string> {
  id: T;
  label: string;
  icon: React.ElementType;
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
    <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 mb-6">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            active === id
              ? 'bg-gradient-to-r from-blue-900/95 via-blue-800/90 to-blue-700/85 border border-blue-200/20 text-white shadow-md shadow-blue-500/20'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Icon className="w-4 h-4" />
          {label}
        </button>
      ))}
    </div>
  );
}
