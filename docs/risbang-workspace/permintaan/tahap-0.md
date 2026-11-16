# Permintaan untuk tahap-0

## [2026-11-16] Dukungan subdivisi pada tugas Kerja Tim
- Dari: Jalur A
- File/endpoint: `backend/src/prisma/schema/workspace.prisma`; `POST /api/workspace/units/:unitId/tasks`; `PATCH /api/workspace/tasks/:taskId`; respons tugas pada endpoint daftar/detail
- Kebutuhan: Form tambah tugas mengikuti referensi membutuhkan pilihan subdivisi. Model `WorkTask` dan kontrak API saat ini hanya mengaitkan tugas ke unit, sehingga subdivisi belum bisa disimpan atau ditampilkan.
- Usulan kontrak: Tambahkan relasi opsional `subdivisionId` ke tugas yang menunjuk ke unit anak yang valid dalam cakupan unit kerja; request body memakai `subdivisionId` (camelCase), response snake_case memuat `subdivision: { id, name } | null`. Validasi backend memastikan subdivisi aktif dan berada di bawah unit kerja pemilik tugas.
- Status: SELESAI (Tahap 3). Migration `20261116150000_tahap3_task_subdivision`: `work_tasks.subdivisionId` (nullable, FK `org_units`, ON DELETE SET NULL). Backend memvalidasi unit anak langsung yang aktif (400 bila tidak). Header unit memuat `subdivisions`, tugas memuat `subdivision: { id, name } | null`, field `subdivisionId` dapat diedit koordinator/pembuat. Form tambah dan ubah tugas menampilkan pilihan bila unit punya anak.

## [2026-11-16] Aktifkan Beranda (HOME_ENABLED)
- Dari: Jalur E
- File/endpoint: `frontend/src/app/routes.tsx` (`export const HOME_ENABLED = false;`)
- Kebutuhan: Beranda Jalur E sudah selesai (`/api/home` + `features/home/HomePage.tsx`). Selama flag masih `false`, `/` tetap dialihkan ke `/program`/`/pengaturan`/`/ruang-kerja` dan Beranda tidak bisa dibuka. Ubah menjadi `true` saat branch Jalur E digabung. Sudah diuji lokal dengan flag `true` (desktop 1400px dan ponsel 390px, akun DPPM, UPDATER, PM), lalu flag dikembalikan.
- Usulan kontrak: `export const HOME_ENABLED = true;` Tidak ada perubahan lain.
- Status: SELESAI (Tahap 3). `HOME_ENABLED = true`; login dan guard tanpa akses kini mendarat di Beranda.

## [2026-11-16] Invalidasi cache Beranda setelah aksi form bersama
- Dari: Jalur E
- File/endpoint: `frontend/src/hooks/useInvalidateDashboard.ts`
- Kebutuhan: Setelah tambah/edit program, update tahap, upload proposal, atau pencairan, angka Beranda ("Update program jatuh tempo", "Program yang perlu perhatian", "Aktivitas terbaru") baru segar setelah 60 detik atau saat tab kembali fokus.
- Usulan kontrak: tambahkan `queryClient.invalidateQueries({ queryKey: ['home'] })` (sama dengan `homeKeys.all` di `src/hooks/queries/home.ts`).
- Status: SELESAI (Tahap 3). `useInvalidateDashboard` juga menginvalidasi `homeKeys.all`.
