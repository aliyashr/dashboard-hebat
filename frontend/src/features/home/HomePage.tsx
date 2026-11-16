// Milik Jalur E (Beranda, Tahap 2). Placeholder Tahap 0 — wireframe wf-1-beranda.
import React from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { PlaceholderPanel } from '../../components/ui/PlaceholderPanel';
import { useAccess } from '../../hooks/useAccess';
import { MAIN_MENU } from '../../app/navigation';
import { ProgramQueueCards } from '../program-queue/components/ProgramQueueCards';

export const HomePage: React.FC = () => {
  const { access } = useAccess();
  const shortcuts = MAIN_MENU.filter((item) => item.to !== '/' && access?.menu[item.menuKey]);
  const memberships = access?.memberships.map((m) => `${m.unit_name} (${m.role.toLowerCase()})`).join(' · ');

  return (
    <AppShell
      header={{
        breadcrumb: ['Beranda'],
        title: `Selamat datang${access?.user.name ? `, ${access.user.name}` : ''}`,
        description: memberships || 'Ringkasan pekerjaan dan program yang perlu perhatian akan tampil di sini.',
      }}
    >
      <div className="space-y-6">
        <PlaceholderPanel jalur="E" title="Beranda personal" wireframe="wf-1-beranda.png.png">
          <p>Ringkasan tugas, “Pekerjaan saya”, program yang perlu perhatian, akses cepat, dan aktivitas terbaru.</p>
        </PlaceholderPanel>

        <ProgramQueueCards variant="full" />

        {shortcuts.length > 0 && (
          <section>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">Buka menu</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {shortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow"
                  >
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <span>
                      <span className="block text-sm font-bold text-slate-900">{item.label}</span>
                      <span className="block text-xs text-slate-500">{item.description}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
};
