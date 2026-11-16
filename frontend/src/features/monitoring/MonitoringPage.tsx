// Milik Jalur F (Monitoring, Tahap 2). Placeholder Tahap 0 — wireframe wf-4-monitoring.
import React from 'react';
import { AppShell } from '../../components/layout/AppShell';
import { PlaceholderPanel } from '../../components/ui/PlaceholderPanel';
import { useAccess } from '../../hooks/useAccess';

const LEVEL_LABEL = { DITJEN: 'Ditjen (semua unit, baca saja)', DIREKTORAT: 'Direktorat Anda', TIM: 'Tim yang Anda koordinasikan' } as const;

export const MonitoringPage: React.FC = () => {
  const { access } = useAccess();
  const level = access?.monitoring.level;

  return (
    <AppShell
      header={{
        breadcrumb: ['Monitoring'],
        title: 'Monitoring',
        description: level ? `Cakupan: ${LEVEL_LABEL[level]}` : undefined,
      }}
    >
      <PlaceholderPanel jalur="F" title="Monitoring progres kerja dan program" wireframe="wf-4-monitoring.png.png">
        <p>Perlu perhatian, tabel per unit dengan drill-down Ditjen › Direktorat › Tim, level tim per PIC, dan satu grafik tren.</p>
      </PlaceholderPanel>
    </AppShell>
  );
};
