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
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-14 shrink-0 items-center gap-3 rounded-full px-5 text-base transition-colors cursor-pointer ${
    isActive ? 'bg-amber-400 text-slate-950 font-bold shadow-sm' : 'bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-950'
  }`;

export const SidebarNavItem: React.FC<NavItemConfig> = ({ to, label, description, icon: Icon, bold, badge }) => (
  <NavLink to={to} className={linkClass}>
    {({ isActive }) => (
      <>
        <Icon className="h-5 w-5 shrink-0" />
        <div className={`${bold ? 'font-bold' : 'font-semibold'} whitespace-nowrap${badge ? ' flex items-center gap-1.5' : ''}`}>
            {label}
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
