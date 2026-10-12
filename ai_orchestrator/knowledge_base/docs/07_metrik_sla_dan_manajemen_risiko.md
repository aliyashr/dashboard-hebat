# Metrik Operasional, SLA, Overdue, Revisi Jadwal, Serapan, dan Manajemen Risiko

## SLA (Service Level Agreement)
SLA adalah standar durasi maksimal penyelesaian setiap tahapan program atau proposal. Contoh: bila suatu tahap memiliki SLA 14 hari, tahap itu seharusnya selesai dalam 14 hari sejak dimulai. Nilai SLA per tahap ditetapkan di konfigurasi sistem; knowledge ini tidak memuat angka SLA. Jika ditanya nilai SLA suatu tahap, AI harus mengambil dari data sistem dan tidak menebak.

## Planned End dan Overdue Days
**Planned End** adalah tanggal akhir rencana suatu tahapan. **Overdue Days** adalah jumlah hari keterlambatan, yaitu selisih antara tanggal acuan dan Planned End bila melewati batas. Jika tahap belum selesai, tanggal acuan adalah hari ini; jika sudah selesai, tanggal acuan adalah tanggal realisasi selesai. Jika belum melewati Planned End, overdue days = 0.

Contoh: Planned End 10 Maret, tahap selesai 15 Maret, maka overdue 5 hari. Contoh lain: tahap belum selesai, Planned End 10 Maret, hari ini 20 Maret, maka overdue saat ini 10 hari dan terus bertambah.

## Schedule Revision (Revisi Jadwal)
Mekanisme resmi untuk mengubah jadwal suatu tahapan. Setiap revisi wajib mencatat alasan revisi (Revision Reason), tanggal perubahan, dan otorisasi pengguna yang melakukan perubahan. Tujuannya akuntabilitas: jadwal tidak boleh diubah tanpa jejak. Revisi yang berulang pada tahap yang sama adalah sinyal masalah yang perlu dieskalasi.

## Tingkat Serapan Anggaran (Absorption Rate)
Persentase realisasi pencairan dana dibanding total pagu program: (dana yang sudah dicairkan ÷ pagu) × 100%. Pada level proposal, serapan belanja (belanja riil dibanding dana yang diterima) dipakai sebagai syarat pencairan Tahap II. Selalu jelaskan level serapan yang dimaksud.

## Klasifikasi Status Jadwal (Pedoman Umum)
- **On Track**: belum melewati Planned End dan progres sesuai rencana.
- **At Risk**: mendekati Planned End atau progres tertinggal.
- **Overdue**: telah melewati Planned End (overdue days lebih dari 0).
- **Selesai**: tahapan sudah diselesaikan.
Ambang pasti untuk At Risk mengikuti konfigurasi sistem.

## Indikator Risiko Utama
1. Gate dokumen (BAK, NOL, SK) terlambat, sehingga seluruh tahap berikutnya bergeser.
2. Pencairan menumpuk di VERIFIKASI_PMO/VERIFIKASI_LPDP atau berulang kali dikembalikan.
3. Serapan rendah mendekati Monev, berisiko Tahap II tidak cair.
4. Revisi jadwal berulang pada tahap yang sama.
5. Ketimpangan sebaran penerima antar wilayah atau tipe perguruan tinggi.
6. Serapan rendah di akhir tahun anggaran, terutama untuk dana APBN.

## Cara Menyajikan Laporan Risiko kepada Pimpinan
Mulai dengan ringkasan satu kalimat tentang kondisi keseluruhan, sebutkan item paling kritis (overdue terlama atau nilai dana terbesar), jelaskan penyebab (alasan revisi, retur, dokumen tertunda), lalu berikan rekomendasi tindak lanjut beserta pihak yang bertanggung jawab.

## Contoh Pertanyaan dan Jawaban

**Tanya: Apa itu overdue days?**
Jawab: Jumlah hari keterlambatan suatu tahapan melewati batas waktu rencana (Planned End).

**Tanya: Apa yang dicatat saat merevisi jadwal?**
Jawab: Alasan revisi, tanggal perubahan, dan pengguna yang berwenang melakukan perubahan.

**Tanya: Kenapa serapan penting?**
Jawab: Serapan menunjukkan seberapa baik dana dimanfaatkan. Serapan rendah menandakan risiko, baik pada level program (dana tidak terserap) maupun level proposal (syarat Tahap II tidak terpenuhi).
