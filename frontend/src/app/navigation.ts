// Konfigurasi menu Risbang Workspace (wf-0-navigasi, ARSITEKTUR.md bagian 6). File bersama, beku setelah Tahap 0.
import { Activity, Briefcase, FileText, Home, MapPin, Settings } from 'lucide-react';
import type { ElementType } from 'react';
import type { MenuAccess } from '../types/access';

export interface NavItem {
  to: string;
  label: string;
  description: string;
  icon: ElementType;
  /** Kunci di /api/me/access `menu` yang menentukan menu ini tampil. */
  menuKey: keyof MenuAccess;
  /** Cocokkan path persis (untuk "/"). */
  end?: boolean;
}

/** 5 menu utama, urutan sesuai wireframe. */
export const MAIN_MENU: NavItem[] = [
  { to: '/', label: 'Beranda', description: 'Pekerjaan & perhatian hari ini', icon: Home, menuKey: 'beranda', end: true },
  { to: '/ruang-kerja', label: 'Ruang Kerja', description: 'Kerja tim & Update Program', icon: Briefcase, menuKey: 'ruang_kerja' },
  { to: '/program', label: 'Program & Proposal', description: 'Dashboard, direktori, aksi', icon: FileText, menuKey: 'program' },
  { to: '/monitoring', label: 'Monitoring', description: 'Progres Ditjen, direktorat, tim', icon: Activity, menuKey: 'monitoring' },
  { to: '/knowledge', label: 'Research Knowledge', description: 'Peta & distribusi riset', icon: MapPin, menuKey: 'knowledge' },
];

/** Menu samping bawah (hanya admin). Profil ditampilkan terpisah di kaki sidebar. */
export const SETTINGS_MENU: NavItem = {
  to: '/pengaturan',
  label: 'Pengaturan',
  description: 'Pengguna, struktur, izin, audit',
  icon: Settings,
  menuKey: 'pengaturan',
};

/** Route yang dulu ada, dialihkan ke route baru (router di app/routes.tsx). */
export const LEGACY_REDIRECTS = {
  '/programs': '/program?tab=program',
  '/proposals': '/program?tab=proposal',
  '/admin': '/program?tab=program&aksi=1',
} as const;
