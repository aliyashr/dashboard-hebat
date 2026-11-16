import React from 'react';
import { EmptyState } from '../../../components/ui/QueryState';

export const QueueSection: React.FC<{
  id: string; title: string; count: number; tone?: 'red' | 'amber' | 'blue'; children: React.ReactNode;
}> = ({ id, title, count, tone = 'blue', children }) => {
  const colors = { red: 'border-red-100 bg-red-50 text-red-800', amber: 'border-amber-100 bg-amber-50 text-amber-900', blue: 'border-blue-100 bg-blue-50 text-blue-900' };
  return (
    <section aria-labelledby={id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className={`flex items-center justify-between gap-3 border-b px-5 py-4 ${colors[tone]}`}>
        <h2 id={id} className="text-sm font-extrabold">{title}</h2>
        <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-bold tabular-nums">{count}</span>
      </div>
      {count ? <div className="divide-y divide-slate-100">{children}</div> : <EmptyState label="Tidak ada yang perlu ditindaklanjuti." />}
    </section>
  );
};

export const QueueRow: React.FC<{
  title: string; description: string; badge?: string; action: string; onAction: () => void;
}> = ({ title, description, badge, action, onAction }) => (
  <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <p className="break-words text-sm font-bold text-slate-900">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{description}</p>
      {badge && <span className="mt-2 inline-flex rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700">{badge}</span>}
    </div>
    <button type="button" onClick={onAction} className="min-h-10 shrink-0 rounded-xl border border-blue-200 bg-white px-4 py-2 text-xs font-bold text-blue-800 transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
      {action}
    </button>
  </div>
);
