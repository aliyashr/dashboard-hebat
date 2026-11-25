# Seed data dummy lengkap (25 November 2026)

File: `backend/src/prisma/seed-demo.js`, skrip `npm run db:seed:demo`, dipanggil juga di akhir `seed.js` (`npm run db:seed`).
Idempoten: data demo lama dihapus lalu dibuat ulang (penanda: nama program di `DEMO_PROGRAMS`, judul milestone CUSTOM di `DEMO_TEAMS`,
URL tautan `demo-risbang-`, metadata log `{ seed: 'demo' }`). Data lain tidak disentuh.
Akun demo hanya lima akun di README.md; akun `@demo.risbang.id` dari versi awal file ini dihapus otomatis bila masih ada.
Tanggal dihitung relatif terhadap hari dijalankan, sehingga status terlambat/minggu ini/akan datang selalu terisi.

## Isi
| Fitur | Data |
|---|---|
| Program | 8 program: DAPT, DAPL, APBN; fase PERUMUSAN/BERJALAN/SELESAI; tahap terlambat (DPPM Desa Binaan, DHK Inkubasi Startup); revisi jadwal NCE + tanggal buka pendaftaran (RKI 2027); tahap custom (PDKN APBN); pagu; dokumen program DRAFTING/REVIEWED/ACCEPTED; bukti tahap; 1 program terarsip. |
| Proposal | 40 proposal tersebar di tahap 16-21 dengan jadwal dan riwayat tahap proposal, 1-2 luaran dan 2 tag, PT di luar Jawa (peta), 1 proposal terarsip. |
| Pencairan | 70/30 dengan semua status: menunggu, verifikasi PMO/LPDP, dikembalikan PMO/LPDP (dengan catatan), cair ke PT/peneliti. |
| Impor Excel | 1 impor sukses (proposal tertaut), 1 impor gagal dengan log galat. |
| Akun & tim | Tidak ada akun baru. Data dipasang ke tim akun README: dppm (koordinator Tim Riset, anggota Tim Konsorsium), dhk (Tim Produk), dbtpp (Tim Kompetensi), setditjen (Sespim Sesditjen). |
| Ruang kerja | 10 milestone CUSTOM (1 terarsip), to-do selesai/berjalan/belum mulai/terlambat/minggu ini; to-do otomatis tahap aktif di-assign ke tim; to-do manual di milestone tahap program dan tahap proposal; to-do lintas Setditjen di milestone pencairan. Tanpa pendukung (setiap tim hanya berisi satu akun demo). |
| Tautan | 4 grup + 10 tautan (Docs, Sheets, Slides, Drive, Forms, Canva, lainnya), sebagian disematkan, kebijakan ubah berbeda. |
| Lainnya | 73 log aktivitas tersebar 14 hari, 1 sesi ASRI contoh, 6 PT tambahan. |

Tidak diisi: katalog program (`ProgramCatalog`, belum dipakai UI) dan `regulation_embeddings` (milik ASRI/Python).

## Verifikasi
- `npm run db:seed:demo` dua kali berturut-turut: jumlah baris sama (idempoten).
- `npm test` 213/213, `test:api`, `test:flow`, `test:access` 13/13, `test:milestone` 21/21, `test:leak` 49 pemeriksaan lolos.
- Setelah dijalankan hanya lima akun README yang ada di tabel `users`.
