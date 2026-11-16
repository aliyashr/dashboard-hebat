import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { UploadProposalResult } from '../../../../types/api';

const MessageList: React.FC<{ items: string[] }> = ({ items }) => (
  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
    {items.map((msg, i) => (
      <li key={i}>{msg}</li>
    ))}
  </ul>
);

/** Peringatan validasi di sisi browser (baris yang akan dilewati). */
export const ClientErrorsBox: React.FC<{ errors: string[] }> = ({ errors }) =>
  errors.length > 0 ? (
    <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-1">
      <span className="font-bold block">Baris berikut akan dilewati:</span>
      <MessageList items={errors} />
    </div>
  ) : null;

/** Ringkasan hasil impor dari server. */
export const ImportResultBox: React.FC<{ result: UploadProposalResult }> = ({ result }) => (
  <div
    className={`p-4 rounded-2xl border text-xs space-y-1 ${
      result.jumlahGagal ? 'bg-red-50 border-red-200 text-red-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'
    }`}
  >
    <span className="font-bold flex items-center gap-1.5">
      <CheckCircle2 className="w-4 h-4" />
      Hasil impor server: {result.jumlahDiimpor} tersimpan, {result.jumlahGagal} gagal.
    </span>
    {result.errors.length > 0 && <MessageList items={result.errors} />}
  </div>
);
