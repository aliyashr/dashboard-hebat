// Ringkasan model hak akses untuk admin di Pengaturan (tab Struktur dan Izin).
// Penjelasan lengkap: docs/risbang-workspace/hak-akses.md.
import React, { useState } from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';

const ITEMS: { title: string; body: string }[] = [
  {
    title: 'Admin sistem',
    body: 'Akses penuh: melihat dan mengubah semua unit, ruang kerja tim, program, proposal, Update Program, Research Knowledge, Monitoring, dan Pengaturan. Semua perubahannya tetap tercatat di audit log.',
  },
  {
    title: 'Pimpinan',
    body: 'Hanya untuk unit Ditjen, Direktorat, Sekretariat, atau Bagian. Melihat unitnya dan semua unit di bawahnya. Pimpinan Ditjen melihat semua program dan Research Knowledge. Pimpinan unit lain melihat program direktoratnya saja; Sekretariat tidak memegang program. Pimpinan hanya melihat, tidak mengubah.',
  },
  {
    title: 'Koordinator',
    body: 'Untuk tim (juga subbagian dan subdirektorat). Mengelola To-do, Milestone, dan Tautan di timnya.',
  },
  {
    title: 'Anggota',
    body: 'Mengubah deskripsi dan status tugas tempat ia menjadi PIC atau pendukung. Bisa membuat tugas bila kebijakan tim mengizinkan semua anggota.',
  },
  {
    title: 'Izin program',
    body: 'Diberikan per direktorat (DPPM, DHK, DBTPP, atau semua): lihat, kelola program, update tahapan, upload proposal, update tahap proposal, update pencairan, dan lihat Research Knowledge. Pemegang izin update otomatis mendapat ruang Update Program direktorat itu.',
  },
];

export const AccessGuide: React.FC = () => {
  const [open, setOpen] = useState(false);
  return (
    <section className="mb-4 rounded-2xl border border-blue-100 bg-blue-50/60 text-xs text-blue-900">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 p-4 text-left"
      >
        <span className="flex items-center gap-2 font-bold">
          <ShieldCheck className="h-5 w-5 shrink-0 text-blue-600" />
          Ringkasan hak akses: akses seseorang = admin sistem + peran di unit + izin program
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <dl className="grid gap-3 border-t border-blue-100 p-4 sm:grid-cols-2">
          {ITEMS.map((item) => (
            <div key={item.title}>
              <dt className="font-bold">{item.title}</dt>
              <dd className="mt-0.5 leading-relaxed text-blue-800">{item.body}</dd>
            </div>
          ))}
          <p className="text-blue-700 sm:col-span-2">
            Peran dan izin bisa digabung. Cakupan akhir seseorang adalah gabungan semuanya. Data di luar cakupan dijawab
            &quot;tidak ditemukan&quot; oleh sistem.
          </p>
        </dl>
      )}
    </section>
  );
};
