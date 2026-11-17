import React from 'react';
import { CheckCircle2 } from 'lucide-react';

type Tone = 'red' | 'amber' | 'blue' | 'violet';

const TONES: Record<Tone, { panel: string; chip: string; badge: string }> = {
  red: { panel: 'bg-rose-50/80', chip: 'bg-rose-500 text-white', badge: 'bg-rose-100 text-rose-700' },
  amber: { panel: 'bg-amber-50/80', chip: 'bg-amber-400 text-white', badge: 'bg-amber-100 text-amber-800' },
  blue: { panel: 'bg-[#eef3fb]', chip: 'bg-blue-500 text-white', badge: 'bg-blue-100 text-blue-800' },
  violet: { panel: 'bg-violet-50/80', chip: 'bg-violet-500 text-white', badge: 'bg-violet-100 text-violet-800' },
};

const QueueToneContext = React.createContext<Tone>('blue');
/** Jumlah item yang langsung tampil; sisanya dibuka dengan "Tampilkan semua". */
const PREVIEW_COUNT = 5;

/** Kelompok antrean: panel berwarna lembut sesuai tingkat urgensi, berisi kartu putih per item. */
export const QueueSection: React.FC<{
  id: string; title: string; count: number; tone?: Tone; description?: string; children: React.ReactNode;
}> = ({ id, title, count, tone = 'blue', description, children }) => {
  const [expanded, setExpanded] = React.useState(false);
  const items = React.Children.toArray(children);
  const hidden = items.length - PREVIEW_COUNT;
  return (
  <section aria-labelledby={id} className={`scroll-mt-6 rounded-[32px] p-5 sm:p-7 ${TONES[tone].panel}`}>
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 id={id} className="text-xl font-semibold tracking-tight text-[#0b2447]">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      <span className={`flex h-9 min-w-9 items-center justify-center rounded-full px-3 text-sm font-semibold tabular-nums ${TONES[tone].chip}`}>{count}</span>
    </div>
    {count ? (
      <QueueToneContext.Provider value={tone}>
        <ul className="space-y-3">{expanded || hidden <= 0 ? items : items.slice(0, PREVIEW_COUNT)}</ul>
        {hidden > 0 && (
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)} className="mt-3 w-full rounded-2xl bg-white/70 px-4 py-3 text-[15px] font-semibold text-[#0b2447] transition hover:bg-white">
            {expanded ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${items.length})`}
          </button>
        )}
      </QueueToneContext.Provider>
    ) : (
      <p className="flex items-center gap-2 rounded-2xl bg-white/70 px-4 py-4 text-[15px] text-slate-500">
        <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Tidak ada yang perlu ditindaklanjuti.
      </p>
    )}
  </section>
  );
};

export const QueueRow: React.FC<{
  title: string; description: string; badge?: string; action: string; onAction: () => void;
}> = ({ title, description, badge, action, onAction }) => {
  const tone = React.useContext(QueueToneContext);
  return (
    <li className="flex flex-col gap-3 rounded-[22px] bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="min-w-0">
        <p className="break-words text-[16px] font-semibold text-[#0b2447]">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">{description}</p>
        {badge && <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold ${TONES[tone].badge}`}>{badge}</span>}
      </div>
      <button type="button" onClick={onAction} className="min-h-11 shrink-0 rounded-full bg-[#0b2447] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
        {action}
      </button>
    </li>
  );
};
