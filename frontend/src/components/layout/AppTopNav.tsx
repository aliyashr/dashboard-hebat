import React, { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { LogOut, Menu, UserRound, X } from 'lucide-react';
import { MAIN_MENU, SETTINGS_MENU, type NavItem } from '../../app/navigation';
import type { MyAccess } from '../../types/access';

/** Label peran singkat (tanpa PIN; dari keanggotaan & permission). */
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
  (name || 'P').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

/** Tutup popover saat klik di luar atau tekan Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: PointerEvent) => { if (ref.current && !ref.current.contains(event.target as Node)) close(); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open, close]);
  return ref;
}

function menuItems(access: MyAccess | undefined) {
  const menu = access?.menu;
  return {
    main: MAIN_MENU.filter((item) => menu?.[item.menuKey]),
    settings: menu?.pengaturan ? SETTINGS_MENU : null,
  };
}

/** Logo institusi di atas konten (desktop) atau di bilah atas (mobile). */
export const BrandLogos: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="flex items-center gap-4">
    {!compact && (
      <>
        <img src="/logos/logo-kemdiktisaintek.png" alt="Kemdiktisaintek" className="h-9 w-auto object-contain" />
        <span className="h-9 w-px bg-slate-300/70" aria-hidden="true" />
      </>
    )}
    <img src="/logos/logo-risbang.webp" alt="Ditjen Risbang" className={`${compact ? 'h-8' : 'h-10'} w-auto object-contain`} />
  </div>
);

/** Tombol bulat rail; label muncul sebagai pil biru yang memanjang ke kiri saat hover/fokus. */
const RailLink: React.FC<{ item: NavItem }> = ({ item }) => {
  const Icon = item.icon;
  return (
    <NavLink to={item.to} end={item.end} aria-label={item.label} className="group relative flex h-14 w-14 items-center justify-center rounded-full focus-visible:outline-none">
      {({ isActive }) => (
        <>
          <span className="pointer-events-none absolute right-0 top-0 flex h-14 items-center whitespace-nowrap rounded-full bg-blue-400 pl-6 pr-[4.25rem] text-[15px] font-semibold text-slate-900 opacity-0 shadow-lg shadow-blue-300/40 transition-all duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
            {item.label}
          </span>
          <span className={`relative flex h-14 w-14 items-center justify-center rounded-full transition-all duration-200 ${
            isActive
              ? 'bg-blue-400 text-slate-900 shadow-md shadow-blue-300/50'
              : 'bg-slate-100/90 text-slate-800 group-hover:bg-blue-400 group-hover:text-slate-900'
          }`}>
            <Icon className="h-[22px] w-[22px]" strokeWidth={1.9} />
          </span>
        </>
      )}
    </NavLink>
  );
};

const RailDivider = () => <span className="my-1 h-px w-12 bg-slate-200" aria-hidden="true" />;

/** Rail navigasi kanan (desktop), mengikuti referensi: tombol ikon bulat, avatar akun di bawah. */
export const AppRail: React.FC<{ access: MyAccess | undefined; userName?: string; onLogout: () => void }> = ({ access, userName, onLogout }) => {
  const { main, settings } = menuItems(access);
  const [home, ...rest] = main;
  const name = access?.user.name || userName || 'Pengguna';
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));

  return (
    <div className="flex h-full flex-col items-center gap-3 border-l border-slate-200/80 bg-white/95 px-5 py-6">
      <nav data-app-nav aria-label="Navigasi utama" className="flex flex-col items-center gap-3">
        {home && <RailLink item={home} />}
        {rest.length > 0 && <RailDivider />}
        {rest.map((item) => <RailLink key={item.to} item={item} />)}
        {settings && <><RailDivider /><RailLink item={settings} /></>}
      </nav>

      <div ref={ref} className="relative mt-auto">
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Menu akun ${name}`}
          onClick={() => setOpen((v) => !v)}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 text-base font-semibold text-white shadow-lg shadow-slate-900/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
        >
          {initialsOf(name) || <UserRound className="h-5 w-5" />}
        </button>
        {open && (
          <div role="menu" className="absolute bottom-0 right-full z-50 mr-3 w-72 overflow-hidden rounded-3xl border border-slate-100 bg-white p-2 shadow-2xl">
            <div className="flex items-center gap-3 px-3 py-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">{initialsOf(name)}</span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold text-slate-900">{name}</span>
                <span className="block truncate text-sm text-slate-500">{accessRoleLabel(access)}</span>
              </span>
            </div>
            <NavLink to="/profil" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-2xl px-3 py-3 text-[15px] font-medium text-slate-700 hover:bg-slate-100">
              <UserRound className="h-5 w-5" /> Profil saya
            </NavLink>
            <button type="button" role="menuitem" onClick={onLogout} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-[15px] font-medium text-red-600 hover:bg-red-50">
              <LogOut className="h-5 w-5" /> Keluar
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/** Bilah atas mobile: logo + tombol "Buka menu" dengan panel turun. */
export const AppMobileNav: React.FC<{ access: MyAccess | undefined; userName?: string; onLogout: () => void }> = ({ access, userName, onLogout }) => {
  const { main, settings } = menuItems(access);
  const items = settings ? [...main, settings] : main;
  const name = access?.user.name || userName || 'Pengguna';
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));

  return (
    <div ref={ref} className="relative flex h-16 items-center gap-3 px-4">
      <BrandLogos compact />
      <button
        type="button"
        aria-label={open ? 'Tutup menu' : 'Buka menu'}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="ml-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-800 transition hover:bg-blue-400"
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <div className="absolute inset-x-3 top-full z-50 mt-1 rounded-[28px] border border-slate-100 bg-white p-3 shadow-2xl">
          <nav data-app-nav aria-label="Navigasi utama" className="flex flex-col gap-1">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setOpen(false)}
                  className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-4 py-3 text-[15px] transition ${isActive ? 'bg-blue-400 font-semibold text-slate-900' : 'font-medium text-slate-700 hover:bg-slate-100'}`}>
                  <Icon className="h-5 w-5" /> {item.label}
                </NavLink>
              );
            })}
            <div className="mt-2 border-t border-slate-100 pt-2">
              <NavLink to="/profil" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 hover:bg-slate-100">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">{initialsOf(name)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-slate-900">{name}</span>
                  <span className="block truncate text-sm text-slate-500">{accessRoleLabel(access)}</span>
                </span>
              </NavLink>
              <button type="button" onClick={onLogout} className="mt-1 flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] font-medium text-red-600 hover:bg-red-50">
                <LogOut className="h-5 w-5" /> Keluar
              </button>
            </div>
          </nav>
        </div>
      )}
    </div>
  );
};
