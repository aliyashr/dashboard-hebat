// Ringkasan model hak akses untuk admin di Pengaturan (tab Struktur). Model: redesign-milestone.md bagian 4.
// Penjelasan lengkap: docs/risbang-workspace/hak-akses.md.
import React, { useState } from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';

const ITEMS: { title: string; body: string }[] = [
  {
    title: 'Admin (pimpinan Ditjen)',
    body: 'Akses penuh: semua unit dan ruang kerja tim, semua program dan proposal, Monitoring, dan Pengaturan. Hanya admin yang melihat dan mengatur daftar anggota, unit, dan akun.',
  },
  {
    title: 'Unit utama',
    body: 'Setiap pengguna lain berada di satu unit utama (DPPM, DHK, DBTPP, atau Setditjen) lewat satu atau lebih tim di bawahnya. Keanggotaan hanya bisa diberikan di tim.',
  },
  {
    title: 'Pengguna DPPM, DHK, DBTPP',
    body: 'Ruang kerja: tim di direktoratnya. Program: melihat semua program, mengubah (program, tahapan, proposal, pencairan) hanya program direktoratnya.',
  },
  {
    title: 'Pengguna Setditjen',
    body: 'Ruang kerja: tim Setditjen, ditambah melihat ruang kerja tim ketiga direktorat. Program: melihat dan mengubah semua program.',
  },
  {
    title: 'Koordinator',
    body: 'Mengelola semua to-do dan milestone custom timnya, mengambil atau meng-assign to-do milestone program, dan mengatur tautan.',
  },
  {
    title: 'Anggota',
    body: 'Mengubah status dan deskripsi to-do tempat ia menjadi PIC atau pendukung. Bisa membuat to-do bila kebijakan tim mengizinkan semua anggota.',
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
          Ringkasan hak akses: hak diturunkan dari unit utama dan peran di tim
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
            Data di luar cakupan lihat dijawab &quot;tidak ditemukan&quot;. Data yang terlihat tetapi tidak boleh diubah dijawab
            &quot;akses ditolak&quot;.
          </p>
        </dl>
      )}
    </section>
  );
};
