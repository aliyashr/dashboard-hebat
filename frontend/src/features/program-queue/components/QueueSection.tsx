import React from 'react';
import { CheckCircle2 } from 'lucide-react';

/** Nada kelompok: merah hanya untuk yang terlambat; sisanya keluarga biru/navy. */
type Tone = 'red' | 'blue' | 'navy';

const TONES: Record<Tone, { dot: string; chip: string; badge: string }> = {
  red: { dot: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700', badge: 'bg-rose-50 text-rose-700' },
  blue: { dot: 'bg-blue-500', chip: 'bg-blue-50 text-blue-700', badge: 'bg-blue-50 text-blue-700' },
  navy: { dot: 'bg-[#0b2447]', chip: 'bg-[#0b2447]/10 text-[#0b2447]', badge: 'bg-slate-100 text-slate-600' },
};

const QueueToneContext = React.createContext<Tone>('blue');
/** Jumlah item yang langsung tampil; sisanya dibuka dengan "Tampilkan semua". */
const PREVIEW_COUNT = 5;

/** Kelompok antrean: panel putih bersih dengan titik warna kecil; kelompok kosong tampil ringkas satu baris. */
export const QueueSection: React.FC<{
  id: string; title: string; count: number; tone?: Tone; description?: string; children: React.ReactNode;
}> = ({ id, title, count, tone = 'blue', description, children }) => {
  const [expanded, setExpanded] = React.useState(false);
  const items = React.Children.toArray(children);
  const hidden = items.length - PREVIEW_COUNT;
  return (
    <section aria-labelledby={id} className="scroll-mt-6 rounded-[28px] bg-white p-5 shadow-[0_14px_40px_-28px_rgba(30,90,230,0.45)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-[#0b2447]">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${count ? TONES[tone].dot : 'bg-slate-300'}`} aria-hidden="true" />
            {title}
          </h2>
          {description && count > 0 && <p className="mt-1 pl-5 text-sm text-slate-500">{description}</p>}
        </div>
        {count ? (
          <span className={`flex h-8 min-w-8 items-center justify-center rounded-full px-3 text-sm font-semibold tabular-nums ${TONES[tone].chip}`}>{count}</span>
        ) : (
          <span className="flex shrink-0 items-center gap-1.5 text-sm text-slate-400"><CheckCircle2 className="h-4 w-4" /> Beres</span>
        )}
      </div>
      {count > 0 && (
        <QueueToneContext.Provider value={tone}>
          <ul className="mt-4 divide-y divide-slate-100 rounded-[20px] bg-[#f7f9fd]">{expanded || hidden <= 0 ? items : items.slice(0, PREVIEW_COUNT)}</ul>
          {hidden > 0 && (
            <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)} className="mt-3 w-full rounded-full px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-[#eef3fb]">
              {expanded ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${items.length})`}
            </button>
          )}
        </QueueToneContext.Provider>
      )}
    </section>
  );
};

export const QueueRow: React.FC<{
  title: string; description: string; badge?: string; action: string; onAction: () => void;
}> = ({ title, description, badge, action, onAction }) => {
  const tone = React.useContext(QueueToneContext);
  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <p className="break-words text-[15px] font-semibold text-[#0b2447]">{title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
          <span>{description}</span>
          {badge && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone].badge}`}>{badge}</span>}
        </p>
      </div>
      <button type="button" onClick={onAction} className="min-h-10 shrink-0 self-start rounded-full bg-[#0b2447] px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 sm:self-auto">
        {action}
      </button>
    </li>
  );
};
