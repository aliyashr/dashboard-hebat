// Primitif tampilan Kerja Tim (gaya referensi KSTI): panel lembut berwarna, tombol tambah bulat,
// pil segmen, garis progres, dialog, dan panel samping.
import React, { useEffect } from 'react';
import { Plus, X } from 'lucide-react';

/** Panel berwarna lembut. tone 'tint' = biru keabuan, 'blue' = biru muda (daftar tautan). */
export const SoftPanel: React.FC<{
  id?: string;
  tone?: 'tint' | 'blue' | 'white';
  title: string;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ id, tone = 'tint', title, subtitle, action, className = '', children }) => {
  const tones = {
    tint: 'bg-[#eef3fb]',
    blue: 'bg-[#d8e7fd]',
    white: 'bg-white shadow-[0_12px_36px_-22px_rgba(30,90,230,0.35)]',
  } as const;
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={`flex min-w-0 scroll-mt-6 flex-col rounded-[32px] p-5 sm:p-7 ${tones[tone]} ${className}`}>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={id ? `${id}-title` : undefined} className="text-2xl font-semibold tracking-tight text-[#0b2447]">{title}</h2>
          {subtitle && <div className="mt-1 text-[15px] text-slate-500">{subtitle}</div>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
};

/** Tombol tambah persegi-bulat biru seperti referensi. */
export const AddButton: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-400 text-slate-900 shadow-md shadow-blue-300/50 transition hover:-translate-y-0.5 hover:bg-blue-500 hover:text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
  >
    <Plus className="h-5 w-5" strokeWidth={2.2} />
  </button>
);

/** Pil segmen (filter). Pilihan aktif berwarna navy. */
export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-2xl bg-white p-1.5 ring-1 ring-slate-200/80">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`flex-1 whitespace-nowrap rounded-xl px-3 py-2 text-[15px] transition ${
            value === option.value ? 'bg-[#0b2447] font-semibold text-white shadow' : 'font-medium text-slate-700 hover:bg-slate-100'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export const ProgressLine: React.FC<{ percent: number; tone?: 'blue' | 'navy' }> = ({ percent, tone = 'blue' }) => (
  <div className="h-2 overflow-hidden rounded-full bg-slate-200/70" role="presentation">
    <div className={`h-full rounded-full transition-all ${tone === 'navy' ? 'bg-[#0b2447]' : 'bg-blue-600'}`} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
  </div>
);

/** Kelas input lembut untuk filter dan form. */
export const softInput = 'w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[15px] text-slate-800 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-100';

function useEscape(onClose: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, enabled]);
}

/** Dialog tengah sederhana (form milestone, tautan, grup). */
export const SoftDialog: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, onClose, children, wide }) => {
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-sm sm:p-6" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl ${wide ? 'max-w-5xl' : 'max-w-lg'}`}>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-[#0b2447]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </section>
    </div>
  );
};

/** Panel samping kanan untuk detail/ubah tugas. */
export const SideDrawer: React.FC<{ label: string; onClose: () => void; children: React.ReactNode }> = ({ label, onClose, children }) => {
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-slate-950/30 backdrop-blur-[2px]" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside role="dialog" aria-modal="true" aria-label={label} className="flex h-full w-full max-w-[480px] flex-col bg-white shadow-2xl sm:rounded-l-[32px]">
        <div className="flex justify-end p-4 pb-0">
          <button type="button" onClick={onClose} aria-label="Tutup panel tugas" className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8">{children}</div>
      </aside>
    </div>
  );
};

export const dateLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
