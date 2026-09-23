import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const btnClass =
  'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 font-bold disabled:opacity-40 hover:bg-slate-50';

/** Navigasi halaman sederhana (Sebelumnya / Berikutnya). Tidak tampil jika hanya 1 halaman. */
export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}> = ({ page, totalPages, onChange }) =>
  totalPages > 1 ? (
    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 text-xs text-slate-600">
      <span>
        Halaman <strong>{page}</strong> dari {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button onClick={() => onChange(Math.max(1, page - 1))} disabled={page <= 1} className={btnClass}>
          <ChevronLeft className="w-3.5 h-3.5" />
          Sebelumnya
        </button>
        <button onClick={() => onChange(Math.min(totalPages, page + 1))} disabled={page >= totalPages} className={btnClass}>
          Berikutnya
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  ) : null;
