import React from 'react';

export const SidebarBrand: React.FC = () => (
  <div className="flex items-center gap-2 mb-8 -mx-4 -mt-4 rounded-none bg-white px-7 py-4 ">
    <div className="flex items-center">
      <img src="/logos/risbang.png" alt="Ditjen Risbang" className="h-9 w-auto max-w-[96px] object-contain" />
    </div>
    <div className="border-l-2 border-slate-200 pl-2">
      <div className="text-blue-900 font-bold text-xl leading-tight">Dashboard</div>
      <div className="text-blue-900 font-bold text-xl leading-tight">Penelitian</div>
    </div>
  </div>
);
