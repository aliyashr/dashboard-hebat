UPDATE "stage_masters"
SET "order" = 21,
    "name" = 'Laporan Akhir',
    "category" = 'Pelaksanaan'
WHERE "scope" = 'PROPOSAL' AND "order" = 20;

UPDATE "stage_masters"
SET "name" = 'Pelaksanaan Program',
    "category" = 'Pelaksanaan'
WHERE "scope" = 'PROPOSAL' AND "order" = 18;

UPDATE "stage_masters"
SET "name" = 'Laporan Kemajuan & Monitoring',
    "category" = 'Pelaksanaan'
WHERE "scope" = 'PROPOSAL' AND "order" = 19;

INSERT INTO "stage_masters" ("order", "name", "category", "scope")
VALUES (20, 'Pencairan Tahap II (30%)', 'Pelaksanaan', 'PROPOSAL')
ON CONFLICT ("scope", "order") DO UPDATE
SET "name" = EXCLUDED."name",
    "category" = EXCLUDED."category";