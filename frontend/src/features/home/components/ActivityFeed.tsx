import React from 'react';
import { Link } from 'react-router-dom';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { HomeActivityItem } from '../../../types/home';
import { relativeTime } from '../lib/homeFormat';
import { HomeSection } from './HomeSection';

const ActivityText: React.FC<{ item: HomeActivityItem }> = ({ item }) => (
  <span className="min-w-0 flex-1 text-slate-700">
    {item.actor && <span className="font-semibold text-slate-900">{item.actor.name} </span>}
    {item.summary}
  </span>
);

/** Aktivitas terbaru di unit dan program yang boleh dilihat pengguna (disaring backend). */
export const ActivityFeed: React.FC<{
  items?: HomeActivityItem[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}> = ({ items, isLoading, error, onRetry }) => (
  <HomeSection title="Aktivitas terbaru" titleId="home-activity">
    {isLoading && !items ? (
      <LoadingState />
    ) : error && !items ? (
      <ErrorState error={error} onRetry={onRetry} />
    ) : !items || items.length === 0 ? (
      <p className="py-6 text-center text-sm text-slate-500">Belum ada aktivitas di tim dan program Anda.</p>
    ) : (
      <ul>
        {items.map((item) => {
          const time = (
            <time dateTime={item.created_at} title={new Date(item.created_at).toLocaleString('id-ID')} className="shrink-0 text-xs text-slate-500">
              {relativeTime(item.created_at)}
            </time>
          );
          return (
            <li key={item.id} className="border-b border-slate-100 last:border-b-0">
              {item.link ? (
                <Link
                  to={item.link}
                  className="-mx-2 flex items-start gap-3 rounded-lg px-2 py-2.5 text-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <ActivityText item={item} />
                  {time}
                </Link>
              ) : (
                <div className="flex items-start gap-3 py-2.5 text-sm">
                  <ActivityText item={item} />
                  {time}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    )}
  </HomeSection>
);
