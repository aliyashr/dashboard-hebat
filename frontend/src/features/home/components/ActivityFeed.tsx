import React from 'react';
import { Link } from 'react-router-dom';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { HomeActivityItem } from '../../../types/home';
import { relativeTime } from '../lib/homeFormat';
import { HomeSection } from './HomeSection';

const initials = (name?: string) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');

const avatar = (item: HomeActivityItem) => (
  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#d8e7fd] text-xs font-semibold text-[#0b2447]" aria-hidden>
    {initials(item.actor?.name)}
  </span>
);

const ActivityText: React.FC<{ item: HomeActivityItem }> = ({ item }) => (
  <span className="min-w-0 flex-1 pt-1 leading-relaxed text-slate-700">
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
      <p className="rounded-2xl bg-white/60 px-4 py-8 text-center text-[15px] text-slate-500">Belum ada aktivitas di tim dan program Anda.</p>
    ) : (
      <ul className="space-y-2">
        {items.map((item) => {
          const time = (
            <time dateTime={item.created_at} title={new Date(item.created_at).toLocaleString('id-ID')} className="shrink-0 pt-1.5 text-sm text-slate-400">
              {relativeTime(item.created_at)}
            </time>
          );
          return (
            <li key={item.id}>
              {item.link ? (
                <Link
                  to={item.link}
                  className="flex items-start gap-3 rounded-2xl bg-white px-4 py-3 text-[15px] transition hover:shadow-md hover:shadow-blue-200/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  {avatar(item)}
                  <ActivityText item={item} />
                  {time}
                </Link>
              ) : (
                <div className="flex items-start gap-3 rounded-2xl bg-white px-4 py-3 text-[15px]">
                  {avatar(item)}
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
