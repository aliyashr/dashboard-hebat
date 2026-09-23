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
  `flex items-start gap-3 px-4 py-3 rounded-2xl transition-all cursor-pointer ${
    isActive ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-bold' : 'text-white/85 hover:text-white hover:bg-white/10'
  }`;

export const SidebarNavItem: React.FC<NavItemConfig> = ({ to, label, description, icon: Icon, bold, badge }) => (
  <NavLink to={to} className={linkClass}>
    {({ isActive }) => (
      <>
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-white/80'}`} />
        <div>
          <div className={`${bold ? 'font-bold' : 'font-semibold'} text-sm${badge ? ' flex items-center gap-1.5' : ''}`}>
            {label}
            {badge && (
              <span
                className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {badge}
              </span>
            )}
          </div>
          <div className={`text-[11px] ${isActive ? 'text-blue-100' : 'text-white/70'}`}>{description}</div>
        </div>
      </>
    )}
  </NavLink>
);
