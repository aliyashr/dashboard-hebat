# Permintaan untuk jalur-b

## [2026-11-16] Pencatatan kriteria antrean pada dokumen arsitektur
- Dari: Jalur B
- File/endpoint: `docs/risbang-workspace/ARSITEKTUR.md` bagian 5.4 (file bersama yang dibekukan).
- Kebutuhan: instruksi Jalur B meminta kriteria dicatat di arsitektur, tetapi melarang perubahan file bersama. Tidak ada perubahan kontrak yang diperlukan: implementasi mengikuti bagian 5.4 yang sudah menetapkan 30 hari untuk proposal dan lebih dari 14 hari untuk pencairan tertahan.
- Usulan kontrak: pertahankan empat kelompok dan seluruh field API. Tambahkan penjelasan bahwa umur memakai hari kalender Jakarta, proposal jatuh tempo hanya berdasarkan jadwal tahap aktif, dan setting tidak valid memakai default. Aturan rinci dan antarmuka fungsi bersama sudah dicatat di `backend/src/modules/program-queue/README.md` sebagai dokumentasi sementara milik B.
- Status: SELESAI (Tahap 3). Catatan pelaksanaan ditambahkan di ARSITEKTUR.md 5.4.

## [2026-11-16] Field mulai aktual pada form tahap bersama
- Dari: Jalur B
- File/endpoint: `frontend/src/features/program-forms/` (file bersama yang dibekukan), `StageUpdatePanel` dan `useProgramStageActions`.
- Kebutuhan: wireframe 2c memuat mulai aktual, sedangkan komponen bersama saat ini hanya menyediakan target/NCE, selesai aktual, dan dokumen. Backend existing sudah menerima `actualStart`, tetapi tipe dan kontrol pada form bersama belum mengeksposnya.
- Usulan kontrak: penambahan field opsional `actualStart` pada hook dan kontrol komponen bersama oleh pemilik Tahap 0, tanpa mengubah props komponen pemanggil. Solusi sementara B memakai seluruh kemampuan form bersama existing; tidak membuat form pengganti atau mengubah file beku.
- Status: SELESAI (Tahap 3). Kolom "Mulai Aktual (opsional)" di `StageDateFields`, aksi `setActualStart` di `useProgramStageActions`, `actualStart` di `services/admin.ts`. Props komponen pemanggil tidak berubah. Validasi tetap di backend (mulai tidak boleh setelah selesai).

## [2026-11-16] Invalidasi cache Beranda setelah aksi antrean
- Dari: Jalur E
- File/endpoint: `frontend/src/hooks/queries/programQueue.ts` (invalidasi setelah aksi panel samping)
- Kebutuhan: "Update program jatuh tempo" dan "Program yang perlu perhatian" di Beranda memakai definisi antrean B, tetapi cache-nya baru segar setelah 60 detik.
- Usulan kontrak: tambahkan `queryClient.invalidateQueries({ queryKey: ['home'] })` di samping `programQueueKeys.all`.
- Status: SELESAI (Tahap 3). `useInvalidateProgramQueue` juga menginvalidasi `homeKeys.all`.
