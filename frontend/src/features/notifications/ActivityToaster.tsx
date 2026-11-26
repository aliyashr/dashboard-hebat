// Notifikasi kecil di kanan bawah setiap ada pengguna lain yang memperbarui data yang relevan (tim sendiri,
// program direktorat sendiri; admin: semua). Tanpa realtime (CLAUDE.md bagian 1): polling ringan GET /api/home/activity
// selama tab terlihat, dan langsung saat tab kembali difokuskan. Data halaman ikut disegarkan saat ada aktivitas baru.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { fetchActivity } from '../../services/home';
import type { ActivityItem } from '../../types/home';

const POLL_MS = 20_000;
const TOAST_MS = 5_000;
/** Paling banyak sekian notifikasi tampil bersamaan; sisanya diringkas. */
const MAX_VISIBLE = 3;

interface Toast {
  key: string;
  title: string;
  body: string;
  link: string | null;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

const toToast = (item: ActivityItem): Toast => ({
  key: item.id,
  title: item.actor?.name ?? 'Seseorang',
  body: item.summary,
  link: item.link,
});

export const ActivityToaster: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const since = useRef<string | null>(null);
  const busy = useRef(false);
  const timers = useRef(new Map<string, number>());

  const dismiss = useCallback((key: string) => {
    window.clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    setToasts((current) => current.filter((t) => t.key !== key));
  }, []);

  const push = useCallback(
    (incoming: Toast[]) => {
      setToasts((current) => [...current, ...incoming].slice(-MAX_VISIBLE));
      for (const toast of incoming) {
        timers.current.set(toast.key, window.setTimeout(() => dismiss(toast.key), TOAST_MS));
      }
    },
    [dismiss],
  );

  const poll = useCallback(async () => {
    if (busy.current || document.hidden) return;
    busy.current = true;
    try {
      const feed = await fetchActivity(since.current ?? undefined);
      since.current = feed.server_time;
      if (feed.items.length === 0) return;
      // Banyak aktivitas sekaligus: tampilkan yang terbaru, sisanya jadi satu notifikasi ringkasan.
      const latest = feed.items.length > MAX_VISIBLE ? feed.items.slice(-(MAX_VISIBLE - 1)) : feed.items;
      const hidden = feed.items.length - latest.length;
      push([
        ...(hidden > 0 ? [{ key: `ringkas-${feed.server_time}`, title: `${hidden} aktivitas lain`, body: 'Ada beberapa pembaruan dari tim Anda.', link: null }] : []),
        ...latest.map(toToast),
      ]);
      // Data di layar ikut disegarkan (hanya query yang sedang tampil).
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
    } catch {
      // Diam saja: notifikasi bukan fitur kritis; percobaan berikutnya di siklus polling selanjutnya.
    } finally {
      busy.current = false;
    }
  }, [push, queryClient]);

  useEffect(() => {
    void poll();
    const interval = window.setInterval(() => void poll(), POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void poll();
    };
    document.addEventListener('visibilitychange', onVisible);
    const pending = timers.current;
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      pending.forEach((id) => window.clearTimeout(id));
      pending.clear();
    };
  }, [poll]);

  if (toasts.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Notifikasi aktivitas"
      aria-live="polite"
      className="activity-toast-offset pointer-events-none fixed z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.key}
          className="pointer-events-auto flex items-start gap-3 rounded-2xl bg-white p-3.5 pr-2 shadow-[0_18px_40px_-18px_rgba(11,36,71,0.45)] ring-1 ring-slate-200 animate-in fade-in slide-in-from-bottom-2"
        >
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0b2447] text-xs font-semibold text-white">
            {initials(toast.title)}
          </span>
          <button
            type="button"
            disabled={!toast.link}
            onClick={() => {
              if (!toast.link) return;
              dismiss(toast.key);
              navigate(toast.link);
            }}
            className="min-w-0 flex-1 text-left disabled:cursor-default"
          >
            <span className="block truncate text-sm font-semibold text-[#0b2447]">{toast.title}</span>
            <span className="mt-0.5 line-clamp-2 block text-sm text-slate-600">{toast.body}</span>
            {toast.link && <span className="mt-1 block text-xs font-semibold text-brand-600">Lihat</span>}
          </button>
          <button
            type="button"
            onClick={() => dismiss(toast.key)}
            aria-label="Tutup notifikasi"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
