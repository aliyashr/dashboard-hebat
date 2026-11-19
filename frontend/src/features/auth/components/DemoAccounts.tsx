import React from 'react';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@gmail.com', password: 'admin12345678' },
  { label: 'Setditjen', email: 'pimpinan-setditjen@gmail.com', password: 'pimpinansetditjen123' },
  { label: 'DPPM', email: 'dppm@gmail.com', password: 'dppm12345678' },
  { label: 'DHK', email: 'dhk@gmail.com', password: 'dhk123456789' },
];

/** Tombol pengisi cepat akun uji coba. */
export const DemoAccounts: React.FC<{ onPick: (email: string, password: string) => void }> = ({ onPick }) => (
  <div className="mt-8 pt-6 border-t border-slate-100">
    <div className="flex items-center justify-between mb-2.5">
      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Akun Uji Coba (Demo)</span>
    </div>
    <div className="grid grid-cols-2 gap-2 text-xs">
      {DEMO_ACCOUNTS.map((acc) => (
        <button
          key={acc.email}
          type="button"
          onClick={() => onPick(acc.email, acc.password)}
          className="p-2.5 text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 transition-colors group"
        >
          <div className="font-semibold text-slate-800 group-hover:text-blue-700">{acc.label}</div>
          <div className="text-xs text-slate-500 font-sans mt-0.5 truncate">{acc.email}</div>
        </button>
      ))}
    </div>
  </div>
);
