# Siklus Hidup dan Monitoring Proposal Kegiatan (Tahap 16–21)

## Konsep
Setelah SK Penetapan Penerima terbit (Tahap 13), setiap proposal yang lolos memasuki siklus proposal: enam tahapan bernomor 16 sampai 21. Siklus ini dipantau per proposal, berbeda dengan Tahap 1–15 yang dipantau per program. Satu program bisa memiliki banyak proposal, masing-masing dengan status dan jadwal sendiri.

## Penjelasan Tahapan

**Tahap 16 – Kontrak Pendanaan.** Penerima dan Ditjen Risbang (atau penyandang dana) menandatangani SP2H/Kontrak Riset yang memuat nilai, jangka waktu, luaran, dan ketentuan pencairan. Indikator: tanggal penandatanganan dan kelengkapan administrasi.

**Tahap 17 – Pencairan Dana Tahap I (70%).** Dana 70% dicairkan setelah kontrak dan administrasi awal lengkap. Pengajuan melewati alur MENUNGGU_PENCAIRAN, VERIFIKASI_PMO, VERIFIKASI_LPDP, CAIR_KE_PT, lalu CAIR_KE_PENELITI (lihat file sumber dana dan pencairan). Indikator: status pencairan dan lama berada di tiap status.

**Tahap 18 – Pelaksanaan Program Riset.** Penerima menjalankan kegiatan riset dan membelanjakan dana. Pada level proposal inilah dipantau progres kegiatan dan realisasi belanja. Jangan dikacaukan dengan Tahap 14 yang bernama sama tetapi berada di level program.

**Tahap 19 – Laporan Kemajuan dan Monitoring Evaluasi (Monev Lapangan/Daring).** Penerima menyampaikan laporan kemajuan; tim melakukan Monev secara lapangan atau daring untuk menilai serapan dan capaian target antara. Hasil Monev menentukan kelayakan pencairan Tahap II.

**Tahap 20 – Pencairan Dana Tahap II (30%).** Dana 30% dicairkan bila Monev menunjukkan serapan minimal 70% dan capaian target antara terpenuhi. Alur verifikasinya sama dengan Tahap I.

**Tahap 21 – Laporan Akhir dan Penyerahan Luaran.** Penerima menyerahkan laporan akhir dan luaran riset (publikasi, paten, prototipe, dan sebagainya sesuai Juknis) serta pernyataan tanggung jawab (SPTJM).

## Alur Ringkas
Kontrak (16) → Cair 70% (17) → Riset berjalan (18) → Laporan Kemajuan dan Monev (19) → Cair 30% (20) → Laporan Akhir dan Luaran (21).

## Risiko yang Perlu Dipantau
- Kontrak terlambat ditandatangani sehingga seluruh tahap setelahnya mundur.
- Pencairan tertahan atau berulang kali dikembalikan (DIKEMBALIKAN_PMO / DIKEMBALIKAN_LPDP).
- Serapan belanja rendah menjelang Monev sehingga Tahap II terancam tidak bisa cair.
- Laporan kemajuan atau laporan akhir terlambat.
- Luaran tidak sesuai target yang dijanjikan di kontrak.

## Contoh Pertanyaan dan Jawaban

**Tanya: Proposal saya sudah cair 70%, apa langkah berikutnya?**
Jawab: Melaksanakan riset (Tahap 18), lalu menyampaikan Laporan Kemajuan untuk Monev (Tahap 19). Jika serapan minimal 70% dan target antara tercapai, Tahap II (30%) dapat diproses (Tahap 20).

**Tanya: Apa bedanya Tahap 14 dan Tahap 18?**
Jawab: Tahap 14 adalah pelaksanaan di level program (seluruh penerima), sedangkan Tahap 18 adalah pelaksanaan riset di level satu proposal.
