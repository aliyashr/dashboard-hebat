# Permintaan untuk jalur-b

## [2026-11-16] Pencatatan kriteria antrean pada dokumen arsitektur
- Dari: Jalur B
- File/endpoint: `docs/risbang-workspace/ARSITEKTUR.md` bagian 5.4 (file bersama yang dibekukan).
- Kebutuhan: instruksi Jalur B meminta kriteria dicatat di arsitektur, tetapi melarang perubahan file bersama. Tidak ada perubahan kontrak yang diperlukan: implementasi mengikuti bagian 5.4 yang sudah menetapkan 30 hari untuk proposal dan lebih dari 14 hari untuk pencairan tertahan.
- Usulan kontrak: pertahankan empat kelompok dan seluruh field API. Tambahkan penjelasan bahwa umur memakai hari kalender Jakarta, proposal jatuh tempo hanya berdasarkan jadwal tahap aktif, dan setting tidak valid memakai default. Aturan rinci dan antarmuka fungsi bersama sudah dicatat di `backend/src/modules/program-queue/README.md` sebagai dokumentasi sementara milik B.
- Status: BARU — untuk pencatatan pemilik Tahap 0, tidak menghalangi implementasi B.

## [2026-11-16] Field mulai aktual pada form tahap bersama
- Dari: Jalur B
- File/endpoint: `frontend/src/features/program-forms/` (file bersama yang dibekukan), `StageUpdatePanel` dan `useProgramStageActions`.
- Kebutuhan: wireframe 2c memuat mulai aktual, sedangkan komponen bersama saat ini hanya menyediakan target/NCE, selesai aktual, dan dokumen. Backend existing sudah menerima `actualStart`, tetapi tipe dan kontrol pada form bersama belum mengeksposnya.
- Usulan kontrak: penambahan field opsional `actualStart` pada hook dan kontrol komponen bersama oleh pemilik Tahap 0, tanpa mengubah props komponen pemanggil. Solusi sementara B memakai seluruh kemampuan form bersama existing; tidak membuat form pengganti atau mengubah file beku.
- Status: BARU.
