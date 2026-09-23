# README — Implementasi Manual Fitur Edit Detail Program (Proyek 1)

Panduan ini untuk menambahkan fitur **Edit Detail Program** secara manual ke proyek 1 (`dashboard-hebat-main`, versi yang frontend React-nya sudah terhubung ke API). Dengan fitur ini, role UPDATER bisa mengubah:

- Nama program
- Direktorat
- Sumber dana (DAPT/DAPL)
- Tahun anggaran
- Pagu anggaran
- Deskripsi

Status program tidak diedit lewat form ini karena dihitung otomatis dari realisasi tahapan.

> Jalan pintas: kalau tidak ingin mengetik manual, ekstrak `patch-edit-program.zip` ke folder proyek dan pilih timpa file yang sudah ada. Setelah itu lompat ke langkah 4 (Restart dan uji).

---

## Daftar isi
- [0. Persiapan](#0-persiapan)
- [1. Backend](#1-backend)
- [2. Frontend](#2-frontend)
- [3. Test (opsional, disarankan)](#3-test-opsional-disarankan)
- [4. Restart dan uji](#4-restart-dan-uji)
- [5. Pemecahan masalah](#5-pemecahan-masalah)
- [Ringkasan file](#ringkasan-file)

---

## 0. Persiapan

1. Hentikan backend dan frontend (`Ctrl + C` di masing-masing jendela PowerShell).
2. Cadangkan proyek dulu. Salin foldernya, atau commit ke Git:
   ```powershell
   cd C:\Users\Lenovo\Downloads\Intern\dashboard_hebat_try-to-be-fixed\dashboard-hebat-main
   git add -A; git commit -m "sebelum fitur edit program"
   ```
3. Tidak perlu migrasi database, `npm install`, atau seed ulang. Semua kolom yang diedit (`name`, `direktorat`, `sumberDana`, `tahunAnggaran`, `pagu`, `deskripsi`) sudah ada di tabel `programs`.

Semua path di bawah relatif terhadap folder `dashboard-hebat-main`.

---

## 1. Backend

### 1.1 `backend/src/modules/admin/admin.services.js`

**a. Tambahkan fungsi `updateProgram`.** Letakkan tepat setelah fungsi `createProgram` berakhir, sebelum komentar `// b. ...` atau `async function uploadProposals`. Fungsi ini memakai `prisma`, `notFound`, `badRequest`, `SUMBER_DANA`, dan `parseRupiah` yang sudah ada di file yang sama.

```js
// ----------------------------------------------------------------------------
// a2. EDIT DETAIL PROGRAM (update sebagian: hanya field yang dikirim yang diubah)
// ----------------------------------------------------------------------------
const EDITABLE_PROGRAM_FIELDS = ['name', 'direktorat', 'sumberDana', 'tahunAnggaran', 'pagu', 'deskripsi'];

async function updateProgram(programId, body = {}) {
  const existing = await prisma.program.findUnique({ where: { id: programId }, select: { id: true } });
  if (!existing) throw notFound('Program tidak ditemukan.');

  const provided = EDITABLE_PROGRAM_FIELDS.filter((f) => body[f] !== undefined);
  if (provided.length === 0) {
    throw badRequest(`Tidak ada data yang diubah. Field yang bisa diedit: ${EDITABLE_PROGRAM_FIELDS.join(', ')}.`);
  }

  const data = {};
  if (body.name !== undefined) {
    const name = String(body.name ?? '').trim();
    if (!name) throw badRequest('Nama program wajib diisi.');
    if (name.length > 255) throw badRequest('Nama program maksimal 255 karakter.');
    data.name = name;
  }
  if (body.direktorat !== undefined) {
    const direktorat = String(body.direktorat ?? '').trim();
    if (!direktorat) throw badRequest('Direktorat wajib diisi.');
    data.direktorat = direktorat;
  }
  if (body.sumberDana !== undefined) {
    if (!SUMBER_DANA.includes(body.sumberDana)) throw badRequest('sumberDana harus DAPT atau DAPL.');
    data.sumberDana = body.sumberDana;
  }
  if (body.tahunAnggaran !== undefined) {
    const tahun = Number(body.tahunAnggaran);
    if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) throw badRequest('tahunAnggaran tidak valid.');
    data.tahunAnggaran = tahun;
  }
  if (body.pagu !== undefined) {
    // null / '' = hapus pagu, dashboard kembali memakai total dana proposal
    const paguValue = body.pagu === null || body.pagu === '' ? null : parseRupiah(body.pagu);
    if (paguValue !== null && paguValue < 0) throw badRequest('Pagu tidak boleh negatif.');
    data.pagu = paguValue;
  }
  if (body.deskripsi !== undefined) {
    const deskripsi = body.deskripsi === null ? '' : String(body.deskripsi).trim();
    data.deskripsi = deskripsi || null;
  }

  const updated = await prisma.program.update({
    where: { id: programId },
    data,
    select: {
      id: true,
      name: true,
      direktorat: true,
      sumberDana: true,
      tahunAnggaran: true,
      pagu: true,
      deskripsi: true,
      updatedAt: true,
    },
  });
  return { ...updated, pagu: updated.pagu === null ? null : Number(updated.pagu) };
}
```

**b. Ekspor fungsinya.** Di bagian paling bawah file, tambahkan `updateProgram` ke `module.exports`:

```js
module.exports = {
  getStageMasters,
  updateProgramSchedule,
  deleteStageDocument,
  createProgram,
  updateProgram,        // <-- TAMBAHKAN
  uploadProposals,
  // ... sisanya tetap
};
```

### 1.2 `backend/src/modules/admin/admin.controller.js`

**a. Tambahkan handler** setelah fungsi `createProgram`:

```js
// a2. EDIT DETAIL PROGRAM
async function updateProgram(req, res) {
  try {
    const program = await adminService.updateProgram(req.params.programId, req.body);
    res.status(200).json({ message: 'Detail program berhasil diperbarui', data: program });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}
```

**b. Ekspor handler-nya** di `module.exports` paling bawah:

```js
module.exports = {
  createProgram,
  updateProgram,        // <-- TAMBAHKAN
  uploadProposals,
  // ... sisanya tetap
};
```

### 1.3 `backend/src/modules/admin/admin.route.js`

Tambahkan satu baris tepat di bawah route `POST /programs`:

```js
router.post('/programs', adminController.createProgram);
router.patch('/programs/:programId', adminController.updateProgram);   // <-- TAMBAHKAN
```

Route ini otomatis terlindungi oleh `router.use(verifyToken, isUpdater)` di bagian atas file. Artinya hanya UPDATER yang bisa memakainya: supervisor mendapat 403, dan permintaan tanpa login mendapat 401.

### 1.4 Cek backend

```powershell
npm start
```

Di PowerShell lain, login dulu untuk mengambil token:

```powershell
$login = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/login -ContentType "application/json" -Body '{"email":"updater@lpdp.go.id","password":"updater123"}'
$token = $login.token
$prog  = (Invoke-RestMethod -Uri http://localhost:5000/api/programs -Headers @{Authorization="Bearer $token"})[0]
$prog.id
```

Lalu coba edit:

```powershell
Invoke-RestMethod -Method Patch -Uri "http://localhost:5000/api/admin/programs/$($prog.id)" `
  -Headers @{Authorization="Bearer $token"} -ContentType "application/json" `
  -Body '{"deskripsi":"Uji edit dari PowerShell"}'
```

Hasil yang benar berisi `message: Detail program berhasil diperbarui`.

`GET /api/programs` mengembalikan array langsung, jadi `[0]` adalah program pertama.

---

## 2. Frontend

### 2.1 `frontend/src/services/admin.ts`

Tambahkan tipe dan fungsi berikut, misalnya tepat sebelum `export async function updateProgramSchedule(`:

```ts
/** Semua field opsional: hanya field yang dikirim yang diubah di server. */
export interface UpdateProgramInput {
  name?: string;
  direktorat?: string;
  sumberDana?: 'DAPT' | 'DAPL';
  tahunAnggaran?: number;
  /** null = hapus pagu (dashboard memakai total dana proposal). */
  pagu?: number | null;
  deskripsi?: string | null;
}

export async function updateProgram(programId: string, input: UpdateProgramInput) {
  const { data } = await api.patch(`/admin/programs/${programId}`, input);
  return data.data as { id: string; name: string };
}
```

### 2.2 `frontend/src/pages/admin/tabs/shared.tsx`

Langkah ini membuat daftar direktorat diambil dari satu tempat, supaya form Buat Program dan form Edit selalu sama.

**a. Ubah dua baris import di bagian atas:**

```tsx
import React, { useEffect, useMemo, useState } from 'react';          // tambah useMemo
import { queryKeys, useProgramSummary } from '../../../hooks/queries'; // tambah useProgramSummary
```

**b. Tambahkan kode berikut** tepat sebelum baris `export const STAGE_CATEGORIES`:

```tsx
export const DEFAULT_DIREKTORAT = ['DPPM', 'Hilirisasi & Kemitraan', 'Bina Talenta Litbang'];

/** Daftar direktorat bawaan + yang sudah ada di database, tanpa duplikat. */
export function useDirektoratOptions(extra?: string) {
  const summaryQuery = useProgramSummary();
  return useMemo(() => {
    const fromApi = (summaryQuery.data?.direktorat_stats ?? []).map((d) => d.name);
    return Array.from(new Set([...DEFAULT_DIREKTORAT, ...fromApi, ...(extra ? [extra] : [])]));
  }, [summaryQuery.data, extra]);
}
```

### 2.3 `frontend/src/pages/admin/tabs/CreateProgramTab.tsx`

Langkah ini opsional, tapi disarankan agar tidak ada daftar direktorat ganda.

1. Hapus baris `const DEFAULT_DIREKTORAT = [...]` di bagian atas file.
2. Hapus baris `const summaryQuery = useProgramSummary();`.
3. Ganti blok `const direktoratOptions = useMemo(() => { ... }, [summaryQuery.data]);` menjadi:
   ```tsx
   const direktoratOptions = useDirektoratOptions();
   ```
4. Rapikan import-nya:
   ```tsx
   import React, { useEffect, useState } from 'react';                  // hapus useMemo jika tidak dipakai lagi
   import { useStageMasters } from '../../../hooks/queries';            // hapus useProgramSummary
   import { CustomStageModal, type CustomStageDraft, type Notify, useDirektoratOptions, useInvalidateDashboard } from './shared';
   ```

### 2.4 File baru: `frontend/src/components/programs/EditProgramModal.tsx`

Buat folder `frontend/src/components/programs/` kalau belum ada, lalu buat file ini dengan isi lengkap berikut.

Beberapa hal yang dilakukan komponen ini:
- Form diisi otomatis dari `GET /api/programs/:id/detail`.
- Yang dikirim ke server hanya kolom yang berubah.
- Isian divalidasi di sisi klien sebelum dikirim.
- Modal dirender lewat portal (`createPortal`) supaya tidak terpotong saat dibuka di dalam modal lain.

```tsx
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation } from '@tanstack/react-query';
import { Pencil, Save, X } from 'lucide-react';
import { useProgramDetail } from '../../hooks/queries';
import { updateProgram, type UpdateProgramInput } from '../../services/admin';
import { getErrorMessage } from '../../lib/api';
import { formatRupiah } from '../../lib/format';
import { ErrorState, LoadingState } from '../ui/QueryState';
import { useDirektoratOptions, useInvalidateDashboard } from '../../pages/admin/tabs/shared';

interface FormState {
  name: string;
  direktorat: string;
  sumberDana: 'DAPT' | 'DAPL';
  tahunAnggaran: string;
  /** Angka tanpa pemisah; kosong = tidak ada pagu. */
  pagu: string;
  deskripsi: string;
}

const inputClass =
  'w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500';

/**
 * Modal edit detail induk program (nama, direktorat, sumber dana, tahun, pagu, deskripsi).
 * Hanya field yang berubah yang dikirim ke server (PATCH).
 * Tahapan & status tidak diedit di sini: status dihitung otomatis dari realisasi tahapan.
 */
export const EditProgramModal: React.FC<{
  programId: string;
  onClose: () => void;
  onSaved?: (message: string) => void;
  onError?: (message: string) => void;
}> = ({ programId, onClose, onSaved, onError }) => {
  const detailQuery = useProgramDetail(programId);
  const detail = detailQuery.data;
  const invalidate = useInvalidateDashboard();
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const direktoratOptions = useDirektoratOptions(detail?.direktorat);
  const [customDirektorat, setCustomDirektorat] = useState(false);

  // Isi form sekali saat data program selesai dimuat
  useEffect(() => {
    if (detail && !form) {
      setForm({
        name: detail.nama_program,
        direktorat: detail.direktorat,
        sumberDana: detail.sumber_dana,
        tahunAnggaran: String(detail.tahun_pelaksanaan),
        pagu: detail.pagu === null ? '' : String(Math.round(detail.pagu)),
        deskripsi: detail.deskripsi ?? '',
      });
    }
  }, [detail, form]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const buildChanges = (): UpdateProgramInput => {
    if (!form || !detail) return {};
    const changes: UpdateProgramInput = {};
    if (form.name.trim() !== detail.nama_program) changes.name = form.name.trim();
    if (form.direktorat.trim() !== detail.direktorat) changes.direktorat = form.direktorat.trim();
    if (form.sumberDana !== detail.sumber_dana) changes.sumberDana = form.sumberDana;
    if (Number(form.tahunAnggaran) !== detail.tahun_pelaksanaan) changes.tahunAnggaran = Number(form.tahunAnggaran);
    const newPagu = form.pagu.trim() === '' ? null : Number(form.pagu);
    const oldPagu = detail.pagu === null ? null : Math.round(detail.pagu);
    if (newPagu !== oldPagu) changes.pagu = newPagu;
    if (form.deskripsi.trim() !== (detail.deskripsi ?? '')) changes.deskripsi = form.deskripsi.trim() || null;
    return changes;
  };

  const mutation = useMutation({
    mutationFn: (changes: UpdateProgramInput) => updateProgram(programId, changes),
    onSuccess: async (_d, changes) => {
      await invalidate();
      onSaved?.(`Detail program "${changes.name ?? detail?.nama_program}" berhasil diperbarui.`);
      onClose();
    },
    onError: (err) => {
      const msg = getErrorMessage(err);
      setError(msg);
      onError?.(msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setError(null);
    if (!form.name.trim()) return setError('Nama program wajib diisi.');
    if (!form.direktorat.trim()) return setError('Direktorat wajib diisi.');
    const tahun = Number(form.tahunAnggaran);
    if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) return setError('Tahun anggaran harus 2000–2100.');
    if (form.pagu.trim() !== '' && (!Number.isFinite(Number(form.pagu)) || Number(form.pagu) < 0)) {
      return setError('Pagu harus berupa angka positif.');
    }
    const changes = buildChanges();
    if (Object.keys(changes).length === 0) return setError('Belum ada perubahan untuk disimpan.');
    mutation.mutate(changes);
  };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setError(null);
    setForm((f) => (f ? { ...f, [key]: value } : f));
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="edit-program-title" className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <h2 id="edit-program-title" className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Pencil className="w-4 h-4 text-blue-600" />
            Edit Detail Program
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {detailQuery.isLoading && <LoadingState label="Memuat detail program..." />}
        {detailQuery.isError && <ErrorState error={detailQuery.error} onRetry={() => detailQuery.refetch()} />}

        {form && detail && (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="ep-name" className="text-xs font-bold text-slate-700">
                Nama Program <span className="text-red-500">*</span>
              </label>
              <input id="ep-name" className={inputClass} value={form.name} maxLength={255} onChange={(e) => set('name', e.target.value)} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="ep-dir" className="text-xs font-bold text-slate-700">
                  Direktorat <span className="text-red-500">*</span>
                </label>
                {customDirektorat ? (
                  <input
                    id="ep-dir"
                    className={inputClass}
                    value={form.direktorat}
                    placeholder="Nama direktorat baru"
                    onChange={(e) => set('direktorat', e.target.value)}
                  />
                ) : (
                  <select id="ep-dir" className={inputClass} value={form.direktorat} onChange={(e) => set('direktorat', e.target.value)}>
                    {direktoratOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setCustomDirektorat((v) => !v)}
                  className="text-[11px] font-semibold text-blue-600 hover:underline"
                >
                  {customDirektorat ? 'Pilih dari daftar' : 'Ketik direktorat lain'}
                </button>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="ep-dana" className="text-xs font-bold text-slate-700">Sumber Pendanaan</label>
                <select
                  id="ep-dana"
                  className={inputClass}
                  value={form.sumberDana}
                  onChange={(e) => set('sumberDana', e.target.value as 'DAPT' | 'DAPL')}
                >
                  <option value="DAPT">DAPT (Dana Abadi Perguruan Tinggi)</option>
                  <option value="DAPL">DAPL (Dana Abadi Penelitian)</option>
                </select>
              </div>

            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="ep-tahun" className="text-xs font-bold text-slate-700">Tahun Anggaran</label>
                <input
                  id="ep-tahun"
                  type="number"
                  min={2000}
                  max={2100}
                  className={inputClass}
                  value={form.tahunAnggaran}
                  onChange={(e) => set('tahunAnggaran', e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="ep-pagu" className="text-xs font-bold text-slate-700">Pagu Anggaran Program (Rp)</label>
                <input
                  id="ep-pagu"
                  type="number"
                  min={0}
                  step={1}
                  className={inputClass}
                  value={form.pagu}
                  placeholder="Kosongkan = pakai total dana proposal"
                  onChange={(e) => set('pagu', e.target.value)}
                />
                <p className="text-[11px] text-slate-500">
                  {form.pagu.trim() !== '' && Number.isFinite(Number(form.pagu))
                    ? `= ${formatRupiah(Number(form.pagu))}`
                    : `Tanpa pagu, anggaran = total dana proposal (${formatRupiah(detail.total_dana_proposal)}).`}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ep-desk" className="text-xs font-bold text-slate-700">Deskripsi & Ruang Lingkup</label>
              <textarea
                id="ep-desk"
                rows={4}
                className={inputClass}
                value={form.deskripsi}
                onChange={(e) => set('deskripsi', e.target.value)}
              />
            </div>

            <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
              Status program (Perumusan / Pelaksanaan / Selesai) dihitung otomatis dari realisasi tahapan. Untuk
              mengubah jadwal, gunakan tab <strong>Update Tahapan & Progres Program</strong>.
            </p>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={mutation.isPending}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-blue-600/20 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {mutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
};
```

### 2.5 `frontend/src/pages/admin/tabs/UpdateProgramTab.tsx`: tombol di Panel Admin

**a. Import.** Tambahkan `Pencil` ke daftar ikon dari `lucide-react`, lalu tambahkan import modal:

```tsx
import {
  // ...ikon lain yang sudah ada
  FileUp,
  Pencil,          // <-- TAMBAHKAN
  PlusCircle,
  Trash2,
} from 'lucide-react';
import { EditProgramModal } from '../../../components/programs/EditProgramModal';   // <-- TAMBAHKAN
```

**b. State.** Tambahkan di dekat state lain di awal komponen:

```tsx
const [editOpen, setEditOpen] = useState(false);
```

**c. Tombol.** Di kotak "PROGRAM TERPILIH", cari:

```tsx
<div className="shrink-0">
  {program.is_overdue ? (
```

Ganti menjadi:

```tsx
<div className="shrink-0 flex items-center gap-2">
  <button
    type="button"
    onClick={() => setEditOpen(true)}
    className="px-3.5 py-2 rounded-xl bg-white border border-blue-300 text-blue-700 hover:bg-blue-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
  >
    <Pencil className="w-3.5 h-3.5" />
    Edit Detail
  </button>
  {program.is_overdue ? (
```

**d. Render modal.** Tambahkan tepat sebelum blok `{customModal && program && (`:

```tsx
{editOpen && program && (
  <EditProgramModal
    programId={program.id}
    onClose={() => setEditOpen(false)}
    onSaved={(msg) => notify('success', msg)}
  />
)}
```

### 2.6 `frontend/src/pages/programs/ProgramsPage.tsx`: tombol di modal Detail

**a. Import:**

```tsx
import { useAuth } from '../../context/AuthContext';
import { EditProgramModal } from '../../components/programs/EditProgramModal';
```

Tambahkan juga `Pencil` ke daftar ikon `lucide-react` di file ini, di samping `Eye` dan `X`.

**b. Supaya header modal ikut berubah setelah diedit**, ambil data terbaru dari daftar program. Cari:

```tsx
<ProgramDetailModal
  program={selectedProgram}
```

Ganti menjadi:

```tsx
<ProgramDetailModal
  program={(allProgramsQuery.data ?? []).find((p) => p.id === selectedProgram.id) ?? selectedProgram}
```

**c. Di dalam komponen `ProgramDetailModal`**, tepat setelah baris `const proposals = proposalsQuery.data?.data ?? [];`, tambahkan:

```tsx
const { user } = useAuth();
const canEdit = user?.role === 'UPDATER';
const [editOpen, setEditOpen] = useState(false);
```

**d. Tombol di header modal.** Cari tombol tutup (ikon `<X className="w-5 h-5" />`) di header, lalu ganti blok tombol itu (termasuk `</div>` penutup header) menjadi:

```tsx
  <div className="flex items-center gap-2 shrink-0">
    {canEdit && (
      <button
        onClick={() => setEditOpen(true)}
        className="px-3 py-2 rounded-xl bg-white border border-blue-300 text-blue-700 hover:bg-blue-50 text-xs font-bold flex items-center gap-1.5 transition"
      >
        <Pencil className="w-3.5 h-3.5" />
        Edit Detail
      </button>
    )}
    <button
      onClick={onClose}
      aria-label="Tutup"
      className="w-9 h-9 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition"
    >
      <X className="w-5 h-5" />
    </button>
  </div>
</div>
{editOpen && <EditProgramModal programId={program.id} onClose={() => setEditOpen(false)} />}
```

Tombol ini hanya muncul untuk UPDATER. Supervisor tetap bisa melihat detail, tapi tidak bisa mengedit.

### 2.7 Cek frontend

```powershell
cd frontend
npx tsc --noEmit -p .
npm run build
```

Kedua perintah harus selesai tanpa error. Peringatan "chunks larger than 500 kB" boleh diabaikan.

---

## 3. Test (opsional, disarankan)

### 3.1 Unit test: `backend/src/modules/admin/test.js`

Tambahkan blok berikut di dalam `describe('Admin Services Testing', ...)`, sebelum blok `// 1. CREATE PROGRAM`. Mock `prisma.program.findUnique` dan `prisma.program.update` sudah tersedia di file itu.

```js
describe('updateProgram', () => {
  it('Hanya mengubah field yang dikirim dan merapikan input', async () => {
    prisma.program.findUnique.mockResolvedValue({ id: 'p1' });
    prisma.program.update.mockResolvedValue({ id: 'p1', name: 'Nama Baru', pagu: '2500000000' });
    const result = await adminService.updateProgram('p1', {
      name: '  Nama Baru  ', pagu: 'Rp 2.500.000.000', deskripsi: '   ',
    });
    expect(prisma.program.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'p1' },
      data: { name: 'Nama Baru', pagu: 2500000000, deskripsi: null },
    }));
    expect(result.pagu).toBe(2500000000);
  });

  it('404 jika program tidak ada', async () => {
    prisma.program.findUnique.mockResolvedValue(null);
    await expect(adminService.updateProgram('x', { name: 'A' })).rejects.toMatchObject({ statusCode: 404 });
  });

  it('400 untuk input tidak valid', async () => {
    prisma.program.findUnique.mockResolvedValue({ id: 'p1' });
    await expect(adminService.updateProgram('p1', {})).rejects.toMatchObject({ statusCode: 400 });
    await expect(adminService.updateProgram('p1', { name: ' ' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(adminService.updateProgram('p1', { sumberDana: 'APBN' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(adminService.updateProgram('p1', { tahunAnggaran: 1990 })).rejects.toMatchObject({ statusCode: 400 });
  });
});
```

Jalankan:

```powershell
npm test
```

### 3.2 Test alur end-to-end (`tests/api.frontend-flow.js`)

Versi lengkapnya ada di `patch-edit-program.zip`. Isinya menguji edit semua kolom, validasi nama kosong, dan penolakan untuk supervisor. Jalankan saat backend menyala:

```powershell
npm run test:flow
```

---

## 4. Restart dan uji

1. Jalankan backend: `npm start`.
2. Jalankan frontend di jendela lain: `cd frontend`, lalu `npm run dev`.
3. Buka `http://localhost:5173` dan login sebagai **updater@lpdp.go.id / updater123**.
4. Uji dari **Panel Admin**, tab **2. Update Tahapan & Progres Program**:
   - Klik **Edit Detail**, ubah nama, direktorat, sumber dana, tahun, pagu, dan deskripsi, lalu klik **Simpan Perubahan**.
   - Pastikan muncul notifikasi hijau, dan isi kotak "PROGRAM TERPILIH" langsung berubah.
5. Uji dari halaman **Program**:
   - Klik **Detail** di salah satu program, lalu **Edit Detail**.
   - Pastikan judul modal ikut berubah setelah disimpan.
6. Uji validasi:
   - Klik Simpan tanpa mengubah apa pun. Harus muncul "Belum ada perubahan untuk disimpan".
   - Kosongkan nama lalu simpan. Harus muncul "Nama program wajib diisi".
   - Kosongkan pagu lalu simpan. Anggaran harus kembali ke total dana proposal.
7. Logout, lalu login sebagai **supervisor@lpdp.go.id / supervisor123**. Tombol **Edit Detail** tidak boleh muncul.

---

## 5. Pemecahan masalah

| Gejala | Penyebab dan solusi |
|---|---|
| `404 Not Found` saat menyimpan | Route belum ditambahkan, atau backend belum di-restart. Cek langkah 1.3, lalu restart `npm start`. |
| `adminService.updateProgram is not a function` | Fungsi belum diekspor di `module.exports` (langkah 1.1b). |
| `403 Akses ditolak` | Login sebagai supervisor. Hanya UPDATER yang boleh mengedit. |
| `400 sumberDana harus DAPT atau DAPL` | Nilai sumber dana selain DAPT/DAPL. Pilih dari dropdown. |
| Error TypeScript `Cannot find module '../../components/programs/EditProgramModal'` | File belum dibuat, atau path folder salah (langkah 2.4). |
| Error TypeScript `useDirektoratOptions is not exported` | Langkah 2.2 belum dilakukan. |
| Modal muncul tapi terpotong atau di belakang modal lain | Pastikan `createPortal` dipakai di `EditProgramModal.tsx`. |
| Data tidak langsung berubah setelah disimpan | Pastikan `useInvalidateDashboard()` dipanggil di `onSuccess` (sudah ada di komponen). Coba refresh halaman. |

---

## Ringkasan file

| File | Jenis perubahan |
|---|---|
| `backend/src/modules/admin/admin.services.js` | Tambah fungsi `updateProgram` dan ekspornya |
| `backend/src/modules/admin/admin.controller.js` | Tambah handler `updateProgram` dan ekspornya |
| `backend/src/modules/admin/admin.route.js` | Tambah `PATCH /programs/:programId` |
| `backend/src/modules/admin/test.js` | Tambah unit test (opsional) |
| `tests/api.frontend-flow.js` | Tambah skenario edit (opsional) |
| `frontend/src/services/admin.ts` | Tambah `UpdateProgramInput` dan `updateProgram()` |
| `frontend/src/pages/admin/tabs/shared.tsx` | Tambah `DEFAULT_DIREKTORAT` dan `useDirektoratOptions()` |
| `frontend/src/pages/admin/tabs/CreateProgramTab.tsx` | Pakai `useDirektoratOptions()` (opsional) |
| `frontend/src/components/programs/EditProgramModal.tsx` | File baru |
| `frontend/src/pages/admin/tabs/UpdateProgramTab.tsx` | Tombol Edit Detail di Panel Admin |
| `frontend/src/pages/programs/ProgramsPage.tsx` | Tombol Edit Detail di modal Detail (khusus UPDATER) |

### Kontrak API

```
PATCH /api/admin/programs/:programId
Authorization: Bearer <token UPDATER>
Content-Type: application/json

Body (semua opsional, minimal satu):
{
  "name": "string",
  "direktorat": "string",
  "sumberDana": "DAPT" | "DAPL",
  "tahunAnggaran": 2000-2100,
  "pagu": number | null,      // null / "" = hapus pagu
  "deskripsi": "string" | null
}

200 -> { "message": "Detail program berhasil diperbarui", "data": { id, name, direktorat, sumberDana, tahunAnggaran, pagu, deskripsi, updatedAt } }
400 -> input tidak valid / tidak ada perubahan
401 -> tanpa token
403 -> bukan UPDATER
404 -> program tidak ditemukan
```
