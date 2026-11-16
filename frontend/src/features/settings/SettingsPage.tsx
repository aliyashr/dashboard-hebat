// Milik Jalur C. Pengaturan (hanya admin sistem / PM) — wireframe wf-5-pengaturan. Placeholder Tahap 0.
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { PlaceholderPanel } from '../../components/ui/PlaceholderPanel';

const TABS = [
  { id: 'pengguna', label: 'Pengguna' },
  { id: 'struktur', label: 'Struktur & Keanggotaan' },
  { id: 'izin', label: 'Izin' },
  { id: 'audit', label: 'Audit log' },
  { id: 'aplikasi', label: 'Aplikasi' },
] as const;

export const SettingsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const active = TABS.find((t) => t.id === searchParams.get('tab')) ?? TABS[0];

  return (
    <AppShell
      header={{
        breadcrumb: ['Pengaturan'],
        title: 'Pengaturan',
        description: 'Pengguna, struktur organisasi, keanggotaan, izin, audit log, dan pengaturan aplikasi.',
        extra: (
          <div className="flex flex-wrap gap-2 border-b border-slate-200">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSearchParams({ tab: tab.id })}
                className={`rounded-t-lg px-4 py-2 text-sm font-semibold ${
                  active.id === tab.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ),
      }}
    >
      <PlaceholderPanel jalur="C" title={active.label} wireframe="wf-5-pengaturan.png.png">
        <p>Kontrak API: /api/org/* (ARSITEKTUR.md 5.5).</p>
      </PlaceholderPanel>
    </AppShell>
  );
};
