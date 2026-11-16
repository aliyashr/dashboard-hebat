# Jalur B — antrean Update Program

Kontrak utama: `docs/risbang-workspace/ARSITEKTUR.md` bagian 5.4. Modul ini hanya membaca data; semua aksi tetap memakai endpoint admin lama dan form bersama Tahap 0.

## Endpoint dan akses

- `GET /api/program-queue/summary?period=week|month|all`: hanya direktorat dengan `PROGRAM_STAGE_UPDATE`, `PROPOSAL_STAGE_UPDATE`, atau `PENCAIRAN_UPDATE`. Kelompok yang tidak diizinkan memiliki hitungan `null`.
- `GET /api/program-queue/:direktorat?period=&program_id=`: 404 untuk direktorat/program yang tidak ada, terarsip, atau di luar cakupan. Kelompok tanpa izin mengembalikan `{ visible: false, items: [] }`.
- `GET /api/program-queue/by-program?program_ids=a,b`: maksimal 100 ID, hanya program aktif dalam `programViewScope`. ID di luar cakupan dihilangkan. Hitungan jatuh tempo memakai minggu berjalan.

`period` default `week`. Nilai tidak valid menghasilkan 400. Response `{ data }`, field snake_case, error `{ message }` berbahasa Indonesia. Tidak ada pengecualian otomatis bagi admin sistem atau pimpinan untuk membuka antrean.

## Kriteria tunggal untuk B, E, dan F

- Hari ini dan selisih umur dihitung sebagai hari kalender Asia/Jakarta. Minggu Senin–Minggu. Tanggal rancangan mengikuti format tanggal UTC yang sudah dipakai endpoint `getProgramStages`.
- Overdue: tahap belum selesai dengan tanggal target sebelum hari ini, termasuk tahap custom dan tahap yang belum dimulai. Tidak dipengaruhi periode. Tahap selesai terlambat tidak masuk.
- Jatuh tempo: belum selesai, target hari ini sampai akhir periode (inklusif). `all` mengambil 100 tahap terdekat. Urutan/nomor tahap memakai `sortSchedules` existing, termasuk sisipan custom; status keterlambatan memakai `getTimelineStatus` existing. Tidak memanggil `recomputeProgramState` karena fungsi itu menulis data.
- Proposal: bukan tahap PROPOSAL terakhir, masih aktif, dan sudah **minimal** `queue.proposal_stale_days` hari sejak `currentStageEnteredAt` (default 30), **atau** jadwal tahap aktif belum selesai dan targetnya lewat. Jadwal tahap lain tidak menjadi pemicu. Dikelompokkan per program dan tahap.
- Pencairan: `DIKEMBALIKAN_PMO`/`DIKEMBALIKAN_LPDP` langsung masuk; `MENUNGGU_PENCAIRAN`/`VERIFIKASI_PMO`/`VERIFIKASI_LPDP` masuk setelah **lebih dari** `queue.pencairan_stale_days` hari (default 14). Status cair tidak masuk. Dikelompokkan per program, tahap pencairan, dan status.
- Program/proposal arsip dikeluarkan dari semua kelompok. Setting tidak ada atau bukan bilangan bulat positif memakai default; modul tidak menulis ulang setting.

Fungsi bersama di `program-queue.queries.js`:

```js
overdueStages(scope, { programId, today, now })
dueStages(scope, { programId, period, today, now })
proposalsNeedMove(scope, { programId, staleDays, today, now })
pencairanNeedAction(scope, { programId, staleDays, today, now })
```

`scope`: `'ALL'`, kode direktorat, atau array kode. Fungsi query menegakkan cakupan data yang diberikan pemanggil; pemanggil wajib membentuk scope dari modul access. Gunakan `getQueue(access, direktorat, options)` atau `getSummary(access, options)` dari service jika perlu pemisahan kelompok berdasarkan permission. Tanpa `staleDays`, query membaca nilai AppSetting sendiri agar E/F memakai kriteria yang sama.

## Frontend

Kartu mempertahankan seluruh props Tahap 0 (`items`, `period`, `variant`, `onSelect`, `className`). Tanpa `items`, ringkasan dimuat otomatis. Hitungan null disembunyikan.

Panel tahap memakai `StageUpdatePanel` + `useProgramStageActions`, panel proposal memakai `ProposalBulkStageBar`, dan panel pencairan memakai `PencairanForm`. Detail proposal dimuat melalui service proposal existing dengan pagination sampai seluruh kelompok ditemukan. Setelah mutasi, query antrean, ringkasan, program, dan proposal diinvalidasi. Tidak ada field/form bisnis baru.

## Verifikasi

```bash
npm test -- --runInBand
npm run test:api
npm run test:flow
npm run test:access
npm --prefix frontend run build
node tests/program-queue.browser.js
```

Tes browser membutuhkan Chrome/Edge lokal (atau `BROWSER_PATH`) dan DB yang sudah di-seed. Tes membuat fixture sementara, menguji 101 proposal, dan membersihkannya kembali. Screenshot di `tmp/program-queue-browser/`.
