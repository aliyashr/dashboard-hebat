// Milik Jalur E. Beranda personal (/) sesuai wf-1-beranda: sapaan + unit & peran, filter periode,
// 4 kotak angka tugas, Pekerjaan saya, Program yang perlu perhatian, Akses cepat, Aktivitas terbaru.
// Semua data disaring backend (/api/home) ke cakupan pengguna.
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { useAccess } from '../../hooks/useAccess';
import { useHomeActivity, useHomeAttention, useHomeMyWork, useHomeSummary } from '../../hooks/queries/home';
import { ActivityFeed } from './components/ActivityFeed';
import { AttentionCard } from './components/AttentionCard';
import { MyWorkCard } from './components/MyWorkCard';
import { QuickActions } from './components/QuickActions';
import { TaskStatCards } from './components/TaskStatCards';
import { greetingWord, longDate } from './lib/homeFormat';

type HomePeriod = 'week' | 'month';
const PERIODS: { key: HomePeriod; label: string }[] = [
  { key: 'week', label: 'Minggu ini' },
  { key: 'month', label: 'Bulan ini' },
];

const jakartaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

const PeriodToggle: React.FC<{ value: HomePeriod; onChange: (value: HomePeriod) => void }> = ({ value, onChange }) => (
  <div role="group" aria-label="Periode" className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
    {PERIODS.map((p) => (
      <button
        key={p.key}
        type="button"
        aria-pressed={value === p.key}
        onClick={() => onChange(p.key)}
        className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
          value === p.key ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
        }`}
      >
        {p.label}
      </button>
    ))}
  </div>
);

export const HomePage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const period: HomePeriod = params.get('period') === 'month' ? 'month' : 'week';
  const setPeriod = (value: HomePeriod) => {
    const next = new URLSearchParams(params);
    if (value === 'week') next.delete('period');
    else next.set('period', value);
    setParams(next, { replace: true });
  };

  const { access } = useAccess();
  const summary = useHomeSummary(period);
  const myWork = useHomeMyWork(period);
  const attention = useHomeAttention();
  const activity = useHomeActivity(20);

  const today = summary.data?.greeting.date ?? jakartaToday();
  const name = summary.data?.greeting.name || access?.user.name || '';
  const membershipsLabel = summary.data?.greeting.memberships_label;
  const canSeePrograms = Boolean(access?.menu.program);

  return (
    <AppShell
      header={{
        breadcrumb: [longDate(today)],
        title: `${greetingWord()}${name ? `, ${name}` : ''}`,
        description: membershipsLabel || (summary.isSuccess ? 'Belum tergabung di unit kerja.' : undefined),
        actions: <PeriodToggle value={period} onChange={setPeriod} />,
      }}
    >
      <div className="space-y-6">
        {summary.isError && !summary.data && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            Ringkasan tugas belum dapat dimuat.
            <button type="button" onClick={() => void summary.refetch()} className="shrink-0 font-bold underline">Coba lagi</button>
          </div>
        )}
        <TaskStatCards stats={summary.data?.task_stats} loading={summary.isPending} />

        <div className={`grid grid-cols-[minmax(0,1fr)] gap-6 ${canSeePrograms ? 'xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : ''}`}>
          <MyWorkCard
            data={myWork.data}
            today={today}
            period={period}
            isLoading={myWork.isPending}
            error={myWork.error}
            onRetry={() => void myWork.refetch()}
          />
          {canSeePrograms && (
            <AttentionCard
              data={attention.data}
              isLoading={attention.isPending}
              error={attention.error}
              onRetry={() => void attention.refetch()}
            />
          )}
        </div>

        <QuickActions />

        <ActivityFeed
          items={activity.data}
          isLoading={activity.isPending}
          error={activity.error}
          onRetry={() => void activity.refetch()}
        />
      </div>
    </AppShell>
  );
};
