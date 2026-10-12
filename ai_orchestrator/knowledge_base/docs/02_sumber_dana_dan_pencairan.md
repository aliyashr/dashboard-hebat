# Sumber Dana, Pagu, Skema Pencairan, dan Status Verifikasi Pencairan

## Sumber Dana Program
Ada tiga sumber dana utama yang dipantau di sistem.

**DAPT (Dana Abadi Perguruan Tinggi)** adalah dana abadi yang dialokasikan untuk penguatan riset, tata kelola, dan sarana di perguruan tinggi. Dana abadi artinya pokok dana dikelola (diinvestasikan) dan hasil pengelolaannya digunakan untuk membiayai program. Program DAPT mengikuti 15 tahapan program standar dan dikelola melalui LPDP.

**DAPL (Dana Abadi Penelitian)** adalah dana abadi khusus untuk pendanaan proposal riset strategis dan pengembangan talenta nasional. Seperti DAPT, DAPL dikelola LPDP dan mengikuti 15 tahapan program standar.

**APBN (Rupiah Murni)** adalah anggaran reguler operasional kementerian yang berbasis tahun anggaran berjalan. Berbeda dengan dana abadi, APBN terikat siklus tahun anggaran, sehingga dana yang tidak terserap dalam tahun berjalan berisiko hangus.

Saat menjawab, AI harus selalu menyebutkan sumber dana yang dimaksud karena alur persetujuan dan pemangku kepentingannya berbeda: program DAPT/DAPL melibatkan LPDP (review Juknis, NOL, verifikasi pencairan), sedangkan APBN murni mengikuti mekanisme anggaran kementerian.

## Pagu Anggaran
Pagu anggaran adalah plafon (batas maksimal) alokasi dana untuk satu program strategis pada tahun anggaran berjalan. Pagu menjadi pembagi dalam perhitungan tingkat serapan anggaran program. Total dana kontrak seluruh penerima dalam program tidak boleh melebihi pagu.

## Skema Pencairan Bertahap 70% – 30%
Dana riset kepada penerima dicairkan dalam dua tahap.

**Tahap I (70%)** dicairkan setelah Kontrak Pendanaan / SP2H ditandatangani dan kelengkapan administrasi awal terpenuhi. Pada tahap proposal, ini adalah Tahap 17.

**Tahap II (30%)** dicairkan setelah Laporan Kemajuan ditinjau dalam Monitoring dan Evaluasi (Monev), dengan serapan minimal 70% dan capaian target antara terpenuhi. Pada tahap proposal, ini adalah Tahap 20.

Contoh perhitungan: untuk kontrak bernilai Rp100.000.000, Tahap I = Rp70.000.000 dan Tahap II = Rp30.000.000. Tahap II baru bisa diproses bila penerima sudah membelanjakan minimal 70% dari dana yang diterima dan target antara tercapai menurut hasil Monev.

Catatan penting untuk AI: dokumen sumber tidak menyebutkan secara eksplisit apakah "serapan minimal 70%" dihitung terhadap dana Tahap I atau terhadap total kontrak. Jika pengguna menanyakan hal ini, AI harus menyampaikan bahwa ketentuan rinci mengikuti Juknis program dan tidak boleh menyatakan satu versi sebagai pasti.

## Alur Status Verifikasi Pencairan
Setiap pengajuan pencairan melewati alur status berikut secara berurutan:

1. **MENUNGGU_PENCAIRAN**: pengajuan pencairan sudah masuk dan menunggu diproses.
2. **VERIFIKASI_PMO**: PMO memeriksa kelengkapan dan kesesuaian berkas pencairan.
3. **VERIFIKASI_LPDP**: LPDP melakukan verifikasi lanjutan sebelum menyalurkan dana.
4. **CAIR_KE_PT**: dana sudah dicairkan ke rekening perguruan tinggi penerima.
5. **CAIR_KE_PENELITI**: dana sudah diteruskan dari perguruan tinggi ke peneliti. Ini status akhir alur pencairan.

Status retur (alur mundur): **DIKEMBALIKAN_PMO** berarti berkas dikembalikan pada tahap verifikasi PMO karena ada kekurangan atau kesalahan. **DIKEMBALIKAN_LPDP** berarti berkas dikembalikan pada tahap verifikasi LPDP. Setelah perbaikan, berkas diajukan kembali dan kembali masuk ke alur verifikasi.

Hal yang perlu diperhatikan saat memantau pencairan: berapa lama suatu pengajuan berada di satu status (aging), apakah ada retur berulang pada pengajuan yang sama, dan alasan retur.

## Tingkat Serapan Anggaran
Serapan anggaran pada level program adalah persentase realisasi pencairan dibanding total pagu program. Rumus: (total dana yang sudah dicairkan ÷ pagu) × 100%. Serapan rendah menjelang akhir tahun anggaran menandakan risiko.

Perlu dibedakan dua istilah serapan. Pertama, serapan pencairan di level program (dicairkan vs pagu). Kedua, serapan belanja di level proposal (belanja riil peneliti vs dana yang diterima), yang menjadi syarat pencairan Tahap II. Jika pengguna hanya menyebut "serapan", AI sebaiknya menanyakan atau menyebutkan level yang dipakai.

## Contoh Pertanyaan dan Jawaban

**Tanya: Kapan dana Tahap II bisa cair?**
Jawab: Setelah Laporan Kemajuan ditinjau melalui Monev, serapan penerima mencapai minimal 70%, dan capaian target antara terpenuhi. Dana Tahap II adalah 30% dari nilai kontrak.

**Tanya: Pencairan saya berstatus DIKEMBALIKAN_PMO, apa yang harus dilakukan?**
Jawab: Berkas dikembalikan PMO untuk diperbaiki. Periksa catatan/alasan retur, lengkapi atau perbaiki berkas, lalu ajukan kembali agar kembali masuk ke VERIFIKASI_PMO.

**Tanya: Apa bedanya CAIR_KE_PT dan CAIR_KE_PENELITI?**
Jawab: CAIR_KE_PT berarti dana sudah masuk ke rekening perguruan tinggi, sedangkan CAIR_KE_PENELITI berarti dana sudah diteruskan dari perguruan tinggi kepada peneliti.
