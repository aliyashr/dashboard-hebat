ALTER TABLE "program_stage_histories" ADD COLUMN "catatan" TEXT;
ALTER TABLE "proposal_stage_histories" ADD COLUMN "catatan" TEXT;

UPDATE "programs"
SET "direktorat" = CASE
  WHEN LOWER("direktorat") = LOWER('Bina Talenta Litbang') THEN 'DBTPP'
  WHEN LOWER("direktorat") = LOWER('Hilirisasi & Kemitraan') THEN 'DHK'
  ELSE "direktorat"
END
WHERE LOWER("direktorat") IN (LOWER('Bina Talenta Litbang'), LOWER('Hilirisasi & Kemitraan'));

UPDATE "stage_masters"
SET "name" = 'Sumbission Proposal'
WHERE "scope" = 'PROGRAM' AND "order" = 9;