# Permintaan untuk tahap-0

## [2026-11-16] Dukungan subdivisi pada tugas Kerja Tim
- Dari: Jalur A
- File/endpoint: `backend/src/prisma/schema/workspace.prisma`; `POST /api/workspace/units/:unitId/tasks`; `PATCH /api/workspace/tasks/:taskId`; respons tugas pada endpoint daftar/detail
- Kebutuhan: Form tambah tugas mengikuti referensi membutuhkan pilihan subdivisi. Model `WorkTask` dan kontrak API saat ini hanya mengaitkan tugas ke unit, sehingga subdivisi belum bisa disimpan atau ditampilkan.
- Usulan kontrak: Tambahkan relasi opsional `subdivisionId` ke tugas yang menunjuk ke unit anak yang valid dalam cakupan unit kerja; request body memakai `subdivisionId` (camelCase), response snake_case memuat `subdivision: { id, name } | null`. Validasi backend memastikan subdivisi aktif dan berada di bawah unit kerja pemilik tugas.
- Status: BARU
