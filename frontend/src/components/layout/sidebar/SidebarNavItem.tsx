import React from 'react';
import { NavLink } from 'react-router-dom';

export interface NavItemConfig {
  to: string;
  label: string;
  description: string;
  icon: React.ElementType;
  /** Menu "Program" memakai font-bold, lainnya font-semibold (sesuai desain). */
  bold?: boolean;
  badge?: string;
  compact?: boolean;
}

export const SidebarNavItem: React.FC<NavItemConfig> = ({ to, label, description, icon: Icon, bold, badge, compact = false }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      `relative flex shrink-0 items-center rounded-t-[18px] transition-colors duration-200 cursor-pointer ${compact ? 'h-14 gap-1 px-1.5 text-[11px] sm:gap-1.5 sm:px-2 sm:text-xs xl:gap-2.5 xl:px-4 xl:text-sm' : 'h-14 gap-2.5 px-5 text-sm sm:gap-3 sm:px-6 sm:text-base'} ${
        isActive
          ? 'bg-slate-100 text-blue-700 font-bold shadow-[0_-4px_14px_rgba(15,23,42,0.04)] after:absolute after:inset-x-0 after:top-full after:h-4 after:bg-slate-100 after:content-[\'\']'
          : 'rounded-b-lg text-slate-700 hover:bg-slate-50 hover:text-slate-950'
      }`
    }
  >
    {({ isActive }) => (
      <>
        <Icon className="h-5 w-5 shrink-0" />
        <div className={`${bold || (!compact && isActive) ? 'font-bold' : 'font-semibold'} whitespace-nowrap${badge ? ' flex items-center gap-1.5' : ''}`}>
            <span className={isActive ? 'underline decoration-2 underline-offset-4 decoration-current' : ''}>
              {label}
            </span>
            {badge && (
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  isActive ? 'bg-slate-950/10 text-slate-900' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {badge}
              </span>
            )}
        </div>
      </>
    )}
  </NavLink>
);
