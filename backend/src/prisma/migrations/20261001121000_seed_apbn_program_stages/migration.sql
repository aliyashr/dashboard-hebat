INSERT INTO "stage_masters" ("order", "name", "category", "scope")
VALUES
  (1, 'Penyusunan Dokumen KAK', 'Penyiapan Dokumen', 'PROGRAM_APBN'),
  (2, 'Penyusunan Dokumen RAB', 'Penyiapan Dokumen', 'PROGRAM_APBN'),
  (3, 'Penyusunan Dokumen Juknis', 'Penyiapan Dokumen', 'PROGRAM_APBN'),
  (4, 'Panduan', 'Penyiapan Dokumen', 'PROGRAM_APBN'),
  (5, 'Call for Proposal', 'Sosialisasi', 'PROGRAM_APBN'),
  (6, 'Penyampaian Proposal', 'Penerimaan', 'PROGRAM_APBN'),
  (7, 'Review Substansi (PMO)', 'Review', 'PROGRAM_APBN'),
  (8, 'Penetapan Penerima', 'Penetapan', 'PROGRAM_APBN'),
  (9, 'SK Penerima (PMO)', 'Penetapan', 'PROGRAM_APBN'),
  (10, 'Pelaksanaan Program', 'Pelaksanaan', 'PROGRAM_APBN'),
  (11, 'Selesai', 'Selesai', 'PROGRAM_APBN')
ON CONFLICT ("scope", "order") DO UPDATE
SET "name" = EXCLUDED."name", "category" = EXCLUDED."category";