import React from 'react';
import { NavLink } from 'react-router-dom';
import { LogOut, UserRound } from 'lucide-react';
import { MAIN_MENU, SETTINGS_MENU, type NavItem } from '../../app/navigation';
import type { MyAccess } from '../../types/access';

/** Label peran singkat di kaki sidebar (tanpa PIN; dari keanggotaan & permission). */
export function accessRoleLabel(access: MyAccess | undefined): string {
  if (!access) return '';
  if (access.user.is_system_admin) return 'PM · Admin Sistem';
  const legacy = access.user.legacy_role;
  if (legacy === 'OPERATOR' && access.user.legacy_operator_direktorat) return `Pengelola Program ${access.user.legacy_operator_direktorat}`;
  if (legacy === 'UPDATER') return 'Pengelola Program';
  if (legacy === 'SUPERVISOR') return 'Supervisor';
  const first = access.memberships[0];
  if (first) {
    const role = first.role === 'PIMPINAN' ? 'Pimpinan' : first.role === 'KOORDINATOR' ? 'Koordinator' : 'Anggota';
    return `${role} · ${first.unit_name}`;
  }
  return 'Pengguna';
}

const initialsOf = (name?: string) =>
  (name || 'P')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

const SidebarLink: React.FC<{ item: NavItem; compact: boolean; onNavigate?: () => void }> = ({ item, compact, onNavigate }) => {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={compact ? item.label : undefined}
      className={({ isActive }) =>
        `group flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
          compact ? 'justify-center px-0' : ''
        } ${
          isActive
            ? 'bg-blue-700 font-bold text-white shadow-sm'
            : 'font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950'
        }`
      }
    >
      <Icon className="h-5 w-5 shrink-0" />
      {!compact && <span className="truncate">{item.label}</span>}
    </NavLink>
  );
};

/** Sidebar kiri sesuai wireframe: 5 menu utama, lalu Pengaturan (admin) dan Profil di bawah. */
export const AppSidebar: React.FC<{
  access: MyAccess | undefined;
  userName?: string;
  compact?: boolean;
  onLogout: () => void;
  onNavigate?: () => void;
}> = ({ access, userName, compact = false, onLogout, onNavigate }) => {
  const menu = access?.menu;
  const items = MAIN_MENU.filter((item) => menu?.[item.menuKey]);
  const name = access?.user.name || userName || 'Pengguna';

  return (
    <div className="flex h-full flex-col gap-4 bg-white px-3 py-4">
      <div className={`flex items-center gap-2 px-1 ${compact ? 'justify-center' : ''}`}>
        <img src="/logos/logo-risbang.webp" alt="Ditjen Risbang" className="h-9 w-auto shrink-0 object-contain" />
        {!compact && (
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-extrabold tracking-tight text-slate-950">Risbang Workspace</p>
            <p className="truncate text-[11px] text-slate-500">Ditjen Risbang · Kemdiktisaintek</p>
          </div>
        )}
      </div>

      <nav aria-label="Navigasi utama" className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {items.map((item) => (
          <SidebarLink key={item.to} item={item} compact={compact} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className="flex flex-col gap-1 border-t border-slate-200 pt-3">
        {menu?.pengaturan && <SidebarLink item={SETTINGS_MENU} compact={compact} onNavigate={onNavigate} />}
        <NavLink
          to="/profil"
          onClick={onNavigate}
          title={compact ? `Profil ${name}` : undefined}
          className={({ isActive }) =>
            `flex min-h-12 items-center gap-3 rounded-xl px-2 py-2 transition-colors ${compact ? 'justify-center' : ''} ${
              isActive ? 'bg-blue-50 ring-1 ring-blue-200' : 'hover:bg-slate-100'
            }`
          }
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-700 text-[11px] font-extrabold text-white">
            {initialsOf(name) || <UserRound className="h-4 w-4" />}
          </span>
          {!compact && (
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-slate-900">{name}</span>
              <span className="block truncate text-[11px] font-semibold text-blue-800">{accessRoleLabel(access)}</span>
            </span>
          )}
        </NavLink>
        <button
          type="button"
          onClick={onLogout}
          title={compact ? 'Keluar' : undefined}
          className={`flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
            compact ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!compact && 'Keluar'}
        </button>
      </div>
    </div>
  );
};
