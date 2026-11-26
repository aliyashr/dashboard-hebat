import React, { createContext, useContext } from 'react';
import type { BreadcrumbItem } from './PageHeader';

/**
 * Slot tambahan di header halaman yang dirender DashboardLayout/AppShell.
 * Dipakai halaman pembungkus (mis. /program) untuk menyisipkan tab dan tombol aksi
 * tanpa mengubah halaman lama yang merender DashboardLayout sendiri.
 */
export interface PageChrome {
  /** Ganti judul/breadcrumb bawaan. */
  title?: React.ReactNode;
  description?: React.ReactNode;
  breadcrumb?: BreadcrumbItem[];
  /** Konten di bawah judul (tab, tombol aksi). */
  headerExtra?: React.ReactNode;
  /** Konten di atas isi halaman (panel aksi). */
  beforeContent?: React.ReactNode;
}

const PageChromeContext = createContext<PageChrome | null>(null);

export const PageChromeProvider: React.FC<{ value: PageChrome; children: React.ReactNode }> = ({ value, children }) => (
  <PageChromeContext.Provider value={value}>{children}</PageChromeContext.Provider>
);

export const usePageChrome = () => useContext(PageChromeContext);
