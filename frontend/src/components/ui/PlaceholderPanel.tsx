import React from 'react';
import { Construction } from 'lucide-react';

/** Penanda halaman/bagian yang kontraknya sudah ada tetapi belum diimplementasikan jalurnya. */
export const PlaceholderPanel: React.FC<{
  jalur: string;
  title: string;
  children?: React.ReactNode;
  wireframe?: string;
}> = ({ jalur, title, children, wireframe }) => (
  <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-slate-700">
    <div className="flex items-start gap-3">
      <Construction className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
      <div className="min-w-0 space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Segera hadir · Jalur {jalur}</p>
        <h2 className="text-lg font-extrabold text-slate-900">{title}</h2>
        {children && <div className="space-y-2 text-sm text-slate-600">{children}</div>}
        {wireframe && (
          <p className="text-xs text-slate-400">
            Rujukan tata letak: docs/risbang-workspace/wireframe/{wireframe}
          </p>
        )}
      </div>
    </div>
  </section>
);
