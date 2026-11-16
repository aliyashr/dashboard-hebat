// Milik Jalur B. Ruang Update Program per direktorat (wf-2c). Placeholder Tahap 0.
// Antrean otomatis (overdue, jatuh tempo, proposal, pencairan) dibangun Jalur B.
// Sementara itu form bersama sudah bisa dipakai di bawah, dengan data dan aturan yang sama.
import React from 'react';
import { useParams } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { PlaceholderPanel } from '../../components/ui/PlaceholderPanel';
import { ProgramActionsPanel } from '../program-forms';

export const ProgramQueuePage: React.FC = () => {
  const { direktorat = '' } = useParams<{ direktorat: string }>();
  const code = direktorat.toUpperCase();

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja', code, 'Update Program'],
        title: `Update Program ${code}`,
        description: `Hanya tampil untuk pengguna dengan izin program di ${code}.`,
      }}
    >
      <div className="space-y-6">
        <PlaceholderPanel jalur="B" title="Antrean update otomatis" wireframe="wf-2c-update-program.png.png">
          <p>Tahapan overdue, tahapan jatuh tempo, proposal perlu pindah tahap, dan pencairan perlu tindak lanjut (GET /api/program-queue/{code}).</p>
        </PlaceholderPanel>
        <ProgramActionsPanel tabs={['update-program', 'update-proposals']} />
      </div>
    </AppShell>
  );
};
