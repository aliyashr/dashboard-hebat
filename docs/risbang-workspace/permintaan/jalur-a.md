# Permintaan untuk jalur-a

## [2026-11-16] Buka form tambah tugas lewat URL
- Dari: Jalur E
- File/endpoint: `frontend/src/features/workspace/TeamWorkspacePage.tsx`
- Kebutuhan: Tombol "Tambah tugas" di Akses cepat Beranda sekarang hanya membuka halaman tim (satu tim) atau `/ruang-kerja` (lebih dari satu tim). Agar langsung membuka form seperti wireframe, halaman tim perlu membaca parameter URL.
- Usulan kontrak: `/ruang-kerja/tim/:unitId?aksi=tambah-tugas` membuka modal tambah tugas bila `capabilities.can_create_task`, lalu parameter dihapus dari URL. Beranda akan memakai URL ini setelah tersedia.
- Status: SELESAI (Tahap 3). `?aksi=tambah-tugas` membuka modal bila `can_create_task`, lalu parameter dihapus. Akses cepat Beranda memakai URL ini untuk pengguna dengan satu tim.

## [2026-11-16] Invalidasi cache Beranda setelah mutasi tugas
- Dari: Jalur E
- File/endpoint: `frontend/src/hooks/queries/workspace.ts` (mutasi tugas/milestone/tautan)
- Kebutuhan: Kotak angka dan "Pekerjaan saya" di Beranda baru segar setelah 60 detik atau saat tab kembali fokus.
- Usulan kontrak: pada `onSuccess` mutasi tugas, tambahkan `queryClient.invalidateQueries({ queryKey: ['home'] })`.
- Status: SELESAI (Tahap 3). Semua mutasi Ruang Kerja dan `useInvalidateWorkspace` juga menginvalidasi `homeKeys.all`.

## [2026-11-16] Catatan: listTasksForUser tidak memuat tugas terlambat dari periode sebelumnya
- Dari: Jalur E
- File/endpoint: `backend/src/modules/workspace/workspace.queries.js` (`listTasksForUser`)
- Kebutuhan: Fungsi ini menyaring `dueDate` tepat di dalam periode, sehingga tugas yang terlambat sejak minggu lalu tidak ikut. Kontrak Beranda butuh "terlambat dulu", jadi Jalur E menulis query sendiri di `modules/home/home.services.js` (hanya baca, aturan akses sama: PIC/pendukung, unit terlihat). Bila F juga membutuhkannya, pertimbangkan opsi `includeOverdue`.
- Usulan kontrak: `listTasksForUser(userId, { period, limit, includeOverdue })`.
- Status: SELESAI (Tahap 3). Opsi `includeOverdue` ditambahkan (default `false`, perilaku lama tetap). Beranda tetap memakai query sendiri karena juga menyaring unit yang terlihat.
