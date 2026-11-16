// Milik Jalur A. Ruang Kerja Tim (wf-2b): tab To-do, Milestone, Kalender, Tautan. Placeholder Tahap 0.
import React from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { PlaceholderPanel } from '../../components/ui/PlaceholderPanel';
import { useAccess } from '../../hooks/useAccess';

const TABS = [
  { id: 'todo', label: 'To-do' },
  { id: 'milestone', label: 'Milestone' },
  { id: 'kalender', label: 'Kalender' },
  { id: 'tautan', label: 'Tautan' },
] as const;

export const TeamWorkspacePage: React.FC = () => {
  const { unitId } = useParams<{ unitId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { access } = useAccess();
  const membership = access?.memberships.find((m) => m.unit_id === unitId);
  const active = TABS.find((t) => t.id === searchParams.get('tab'))?.id ?? 'todo';
  const unitName = membership?.unit_name ?? 'Ruang kerja tim';

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja', ...(membership?.path.slice(1).map((p) => p.name) ?? []), unitName],
        title: unitName,
        description: membership ? `Peran saya: ${membership.role.toLowerCase()}` : undefined,
        extra: (
          <div className="flex flex-wrap gap-2 border-b border-slate-200">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSearchParams({ tab: tab.id })}
                className={`rounded-t-lg px-4 py-2 text-sm font-semibold ${
                  active === tab.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ),
      }}
    >
      <PlaceholderPanel jalur="A" title={`Tab ${TABS.find((t) => t.id === active)?.label}`} wireframe="wf-2b-ruang-kerja-tim.png.png">
        <p>
          Kontrak API: /api/workspace/units/{'{unitId}'}/tasks, /milestones, /calendar, /links (ARSITEKTUR.md 5.3).
        </p>
        <p>
          <Link to="/ruang-kerja" className="font-semibold text-blue-700 hover:underline">
            Kembali ke Ruang Kerja
          </Link>
        </p>
      </PlaceholderPanel>
    </AppShell>
  );
};
