// Nilai awal Pengaturan > Aplikasi (tabel app_settings). Satu-satunya sumber: dipakai seed-org.js
// (mengisi baris yang belum ada) dan org.services.js (cadangan bila baris belum ada di database).
const DEFAULT_SETTINGS = Object.freeze({
  'app.name': 'Dashboard Program Pendanaan Ditjen Risbang',
  'app.description':
    'Informasi program dan kegiatan riset dalam satu dashboard terpadu. Pantau progres program, tahapan, proposal penelitian, pendanaan, dan capaian riset lintas direktorat.',
  'app.institution_unit': 'Direktorat Jenderal Riset dan Pengembangan',
  'app.institution_name': 'Kementerian Pendidikan Tinggi,\nSains dan Teknologi',
  'app.address': 'Gedung D Lantai 3, Jl. Pintu Satu Senayan, Gelora,\nKecamatan Tanah Abang, Jakarta Pusat',
  'queue.proposal_stale_days': 30,
  'queue.pencairan_stale_days': 14,
});

/** Kunci yang boleh dibaca tanpa login (identitas aplikasi: judul tab, footer). */
const PUBLIC_SETTING_KEYS = Object.freeze(Object.keys(DEFAULT_SETTINGS).filter((key) => key.startsWith('app.')));

/** Nilai bawaan lama yang pernah ditulis seed; diganti ke default baru saat seed dijalankan. */
const LEGACY_SEEDED_VALUES = Object.freeze({ 'app.name': 'Risbang Workspace' });

module.exports = { DEFAULT_SETTINGS, PUBLIC_SETTING_KEYS, LEGACY_SEEDED_VALUES };
