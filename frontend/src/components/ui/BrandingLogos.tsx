import React from 'react';

export const DitjenRisetbangLogo: React.FC<{ className?: string }> = ({ 
  className = 'h-8 w-auto' 
}) => (
  <img 
    src="/logos/logo-risbang.webp" 
    alt="Logo Ditjen Risetbang" 
    className={`object-contain ${className}`} 
  />
);

export const KemdiktisaintekLogo: React.FC<{ className?: string }> = ({ className = 'h-8 w-auto' }) => (
  <div className={`flex items-center gap-2 ${className}`}>
    {/* Tut Wuri Handayani / Kemdiktisaintek emblem representation */}
    <svg className="w-7 h-7 shrink-0 text-blue-800" viewBox="0 0 100 100" fill="currentColor">
      <circle cx="50" cy="50" r="45" fill="#1E3A8A" />
      <circle cx="50" cy="50" r="38" fill="#F8FAFC" />
      <polygon points="50,18 60,38 82,38 65,52 71,74 50,60 29,74 35,52 18,38 40,38" fill="#F59E0B" />
      <circle cx="50" cy="50" r="14" fill="#1E3A8A" />
      <circle cx="50" cy="50" r="8" fill="#FFFFFF" />
    </svg>
    <div className="flex flex-col text-left leading-none">
      <span className="text-[10px] font-bold text-slate-900 tracking-tight">KEMDIKTISAINTEK</span>
      <span className="text-[8px] text-slate-500 font-medium">Republik Indonesia</span>
    </div>
  </div>
);

export const LpdpLogo: React.FC<{ className?: string }> = ({ 
  className = 'h-8 w-auto' 
}) => (
  <img 
    src="/logos/lpdp.png" 
    alt="Logo LPDP" 
    className={`object-contain ${className}`} 
  />
);

