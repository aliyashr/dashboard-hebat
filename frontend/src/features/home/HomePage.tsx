// Milik Jalur E. Beranda personal (/) sesuai wf-1-beranda: sapaan + unit & peran, filter periode,
// 4 kotak angka tugas (tugas tim + tugas program), Pekerjaan saya, SATU kartu program (antrean Update Program
// bila punya izin tahapan, selain itu Program yang perlu perhatian), Timeline, Akses cepat, Aktivitas terbaru.
// Semua data disaring backend (/api/home) ke cakupan pengguna.
import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { useAccess } from '../../hooks/useAccess';
import { useHomeActivity, useHomeAttention, useHomeMyWork, useHomeSummary } from '../../hooks/queries/home';
import { ActivityFeed } from './components/ActivityFeed';
import { MyWorkCard } from './components/MyWorkCard';
import { ProgramFocusCard } from './components/ProgramFocusCard';
import { QuickActions } from './components/QuickActions';
import { TaskStatCards } from './components/TaskStatCards';
import { HomeTimeline } from './components/HomeTimeline';
import { greetingWord, longDate } from './lib/homeFormat';

type HomePeriod = 'week' | 'month';
const PERIODS: { key: HomePeriod; label: string }[] = [
  { key: 'week', label: 'Minggu ini' },
  { key: 'month', label: 'Bulan ini' },
];

const jakartaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

const PeriodToggle: React.FC<{ value: HomePeriod; onChange: (value: HomePeriod) => void }> = ({ value, onChange }) => (
  <div role="group" aria-label="Periode" className="inline-flex rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200/80">
    {PERIODS.map((p) => (
      <button
        key={p.key}
        type="button"
        aria-pressed={value === p.key}
        onClick={() => onChange(p.key)}
        className={`rounded-xl px-5 py-2 text-[15px] transition ${
          value === p.key ? 'bg-[#0b2447] font-semibold text-white shadow' : 'font-medium text-slate-600 hover:bg-slate-100'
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

  const { access, can } = useAccess();
  // Sama dengan backend (home.services myProgramUpdates): direktorat antrean yang punya izin tahapan.
  const hasQueue = (access?.program_queue_direktorats ?? []).some((d) => can('stage_update', d));
  const canSeePrograms = Boolean(access?.menu.program);
  const showAttention = canSeePrograms && !hasQueue;
  const summary = useHomeSummary(period);
  const myWork = useHomeMyWork(period);
  const attention = useHomeAttention(showAttention);
  const activity = useHomeActivity(20);

  const today = summary.data?.greeting.date ?? jakartaToday();
  const name = summary.data?.greeting.name || access?.user.name || '';
  const membershipsLabel = summary.data?.greeting.memberships_label;

  return (
    <AppShell
      header={{
        breadcrumb: [longDate(today)],
        title: <>{greetingWord()}{name ? <>, <span className="text-[#2f80ed]">{name}</span></> : ''}</>,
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

        <div className={`grid grid-cols-[minmax(0,1fr)] gap-6 ${hasQueue || showAttention ? 'xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : ''}`}>
          <MyWorkCard
            data={myWork.data}
            today={today}
            isLoading={myWork.isPending}
            error={myWork.error}
            onRetry={() => void myWork.refetch()}
          />
          {hasQueue ? (
            <ProgramFocusCard
              mode="queue"
              period={period}
              data={myWork.data}
              isLoading={myWork.isPending}
              error={myWork.error}
              onRetry={() => void myWork.refetch()}
            />
          ) : showAttention ? (
            <ProgramFocusCard
              mode="attention"
              data={attention.data}
              isLoading={attention.isPending}
              error={attention.error}
              onRetry={() => void attention.refetch()}
              monitoringPath={access?.menu.monitoring ? '/monitoring' : '/program?tab=program'}
            />
          ) : null}
        </div>

        <HomeTimeline data={myWork.data} today={today} />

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
