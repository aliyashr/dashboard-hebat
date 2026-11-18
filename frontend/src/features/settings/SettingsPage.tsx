// Milik Jalur C. Pengaturan (hanya admin sistem / Administrator) — wireframe wf-5-pengaturan.
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { UsersTab } from './components/UsersTab';
import { OrgStructureTab } from './components/OrgStructureTab';
import { PermissionsTab } from './components/PermissionsTab';
import { AuditLogsTab } from './components/AuditLogsTab';
import { AppSettingsTab } from './components/AppSettingsTab';
import { AccessGuide } from './components/AccessGuide';

const TABS = [
  { id: 'pengguna', label: 'Pengguna' },
  { id: 'struktur', label: 'Struktur & Keanggotaan' },
  { id: 'izin', label: 'Izin' },
  { id: 'audit', label: 'Audit log' },
  { id: 'aplikasi', label: 'Aplikasi' },
] as const;

export const SettingsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTabId = searchParams.get('tab') || TABS[0].id;
  const active = TABS.find((t) => t.id === activeTabId) ?? TABS[0];

  return (
    <AppShell
      header={{
        breadcrumb: ['Pengaturan'],
        title: 'Pengaturan Sistem',
        description: 'Kelola akun pengguna, struktur organisasi, keanggotaan unit, izin program, audit log, dan pengaturan global.',
        extra: (
          <div className="flex flex-wrap gap-2 border-b border-slate-200">
            {TABS.map((tab) => {
              const isCurrent = active.id === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSearchParams({ tab: tab.id })}
                  className={`rounded-t-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
                    isCurrent
                      ? 'bg-white text-brand-700 shadow-sm border-t border-x border-slate-200 -mb-px'
                      : 'text-slate-500 hover:text-slate-800 hover:bg-white/50'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ),
      }}
    >
      <div className="py-2">
        {(active.id === 'struktur' || active.id === 'izin') && <AccessGuide />}
        {active.id === 'pengguna' && <UsersTab />}
        {active.id === 'struktur' && <OrgStructureTab />}
        {active.id === 'izin' && <PermissionsTab />}
        {active.id === 'audit' && <AuditLogsTab />}
        {active.id === 'aplikasi' && <AppSettingsTab />}
      </div>
    </AppShell>
  );
};
