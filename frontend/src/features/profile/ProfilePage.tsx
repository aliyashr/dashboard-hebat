// Milik Jalur C. Profil (tim & izin saya, ubah nama & kata sandi). Tahap 0: tampilan baca dari /api/me/access.
import React from 'react';
import { AppShell } from '../../components/layout/AppShell';
import { PlaceholderPanel } from '../../components/ui/PlaceholderPanel';
import { useAccess } from '../../hooks/useAccess';
import { accessRoleLabel } from '../../components/layout/AppSidebar';

const PERMISSION_LABEL: Record<string, string> = {
  PROGRAM_VIEW: 'Lihat program & proposal',
  PROGRAM_MANAGE: 'Kelola program',
  PROGRAM_STAGE_UPDATE: 'Update tahapan program',
  PROPOSAL_UPLOAD: 'Upload proposal',
  PROPOSAL_STAGE_UPDATE: 'Update tahapan proposal',
  PENCAIRAN_UPDATE: 'Update pencairan',
  KNOWLEDGE_VIEW: 'Lihat Research Knowledge',
};

export const ProfilePage: React.FC = () => {
  const { access } = useAccess();

  return (
    <AppShell header={{ breadcrumb: ['Profil'], title: access?.user.name ?? 'Profil', description: access?.user.email }}>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Tim & unit saya</h2>
          <p className="mt-1 text-xs text-slate-500">{accessRoleLabel(access)}</p>
          {access?.memberships.length ? (
            <ul className="mt-3 divide-y divide-slate-100">
              {access.memberships.map((m) => (
                <li key={m.unit_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="font-semibold text-slate-800">{m.unit_name}</span>
                  <span className="text-xs font-bold text-blue-800">{m.role}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Belum menjadi anggota unit mana pun.</p>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">Izin saya</h2>
          {access?.permissions.length ? (
            <ul className="mt-3 divide-y divide-slate-100">
              {access.permissions.map((p) => (
                <li key={`${p.permission}-${p.scope ?? 'ALL'}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-slate-800">{PERMISSION_LABEL[p.permission] ?? p.permission}</span>
                  <span className="text-xs font-bold text-slate-600">{p.scope ?? 'Semua direktorat'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Tidak ada izin program.</p>
          )}
        </section>

        <div className="lg:col-span-2">
          <PlaceholderPanel jalur="C" title="Ubah nama & kata sandi">
            <p>Kontrak API: GET/PATCH /api/me/profile, PUT /api/me/password (ARSITEKTUR.md 5.5).</p>
          </PlaceholderPanel>
        </div>
      </div>
    </AppShell>
  );
};
