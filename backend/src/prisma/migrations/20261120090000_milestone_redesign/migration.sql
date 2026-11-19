-- =============================================================================
-- Redesign milestone dan to-do (docs/risbang-workspace/redesign-milestone.md, R1).
-- Setiap to-do wajib melekat ke milestone; milestone bisa TAHAP_PROGRAM, TAHAP_PROPOSAL, atau CUSTOM.
-- Ditulis manual (bukan hasil `migrate diff` mentah): tabel regulation_embeddings milik Python dan index
-- user_permissions NULLS NOT DISTINCT tidak boleh disentuh.
-- =============================================================================

-- 1. Enum dan kolom baru ---------------------------------------------------------
CREATE TYPE "MilestoneKind" AS ENUM ('TAHAP_PROGRAM', 'TAHAP_PROPOSAL', 'CUSTOM');

ALTER TABLE "milestones" DROP CONSTRAINT "milestones_createdById_fkey";
ALTER TABLE "work_tasks" DROP CONSTRAINT "work_tasks_milestoneId_fkey";
ALTER TABLE "work_tasks" DROP CONSTRAINT "work_tasks_picUserId_fkey";
ALTER TABLE "work_tasks" DROP CONSTRAINT "work_tasks_createdById_fkey";

ALTER TABLE "milestones"
  ADD COLUMN "kind" "MilestoneKind" NOT NULL DEFAULT 'CUSTOM',
  ADD COLUMN "programId" TEXT,
  ADD COLUMN "proposalStageMasterId" INTEGER,
  ADD COLUMN "stageScheduleId" TEXT,
  ALTER COLUMN "unitId" DROP NOT NULL,
  ALTER COLUMN "targetDate" DROP NOT NULL,
  ALTER COLUMN "createdById" DROP NOT NULL;

ALTER TABLE "work_tasks"
  ADD COLUMN "followsStage" BOOLEAN NOT NULL DEFAULT false,
  ALTER COLUMN "unitId" DROP NOT NULL,
  ALTER COLUMN "picUserId" DROP NOT NULL,
  ALTER COLUMN "createdById" DROP NOT NULL;

-- 2. Backfill: to-do lama tanpa milestone -> milestone CUSTOM "Tugas Umum" per tim ----------
--    (milestone lama otomatis menjadi CUSTOM lewat default kolom kind)
INSERT INTO "milestones" ("id", "kind", "unitId", "title", "description", "targetDate", "createdById", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, 'CUSTOM', t."unitId", 'Tugas Umum',
       'Dibuat otomatis untuk to-do lama yang belum punya milestone.',
       make_date(EXTRACT(YEAR FROM (now() AT TIME ZONE 'Asia/Jakarta'))::int, 12, 31),
       (array_agg(t."createdById" ORDER BY t."createdAt"))[1], now(), now()
FROM "work_tasks" t
WHERE t."milestoneId" IS NULL
GROUP BY t."unitId";

UPDATE "work_tasks" t
SET "milestoneId" = m."id"
FROM "milestones" m
WHERE t."milestoneId" IS NULL
  AND m."unitId" = t."unitId"
  AND m."title" = 'Tugas Umum'
  AND m."description" = 'Dibuat otomatis untuk to-do lama yang belum punya milestone.';

-- To-do lama tanpa deadline memakai deadline milestone-nya.
UPDATE "work_tasks" t
SET "dueDate" = m."targetDate"
FROM "milestones" m
WHERE t."dueDate" IS NULL AND t."milestoneId" = m."id";

-- 3. Backfill: milestone TAHAP_PROGRAM per jadwal tahap program aktif ----------------------
INSERT INTO "milestones" ("id", "kind", "programId", "stageScheduleId", "title", "sortOrder", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, 'TAHAP_PROGRAM', s."programId", s."id",
       COALESCE(sm."name", s."customName", 'Tahapan Tambahan'),
       COALESCE(sm."order", s."customOrder", 99), now(), now()
FROM "program_stage_schedules" s
JOIN "programs" p ON p."id" = s."programId" AND p."archivedAt" IS NULL
LEFT JOIN "stage_masters" sm ON sm."id" = s."stageMasterId";

-- Satu to-do otomatis per milestone TAHAP_PROGRAM, kecuali tahap akhir "Selesai"
-- (diisi otomatis oleh maybeMarkProgramSelesai). Status awal mengikuti realisasi tahap.
INSERT INTO "work_tasks" ("id", "milestoneId", "title", "status", "completedAt", "followsStage", "sortOrder", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, m."id", m."title",
       (CASE WHEN s."actualEnd" IS NOT NULL THEN 'SELESAI'
             WHEN s."actualStart" IS NOT NULL THEN 'BERJALAN'
             ELSE 'BELUM_MULAI' END)::"WorkTaskStatus",
       s."actualEnd", true, 0, now(), now()
FROM "milestones" m
JOIN "program_stage_schedules" s ON s."id" = m."stageScheduleId"
LEFT JOIN "stage_masters" sm ON sm."id" = s."stageMasterId"
WHERE m."kind" = 'TAHAP_PROGRAM'
  AND COALESCE(sm."category", s."customCategory", '') <> 'Selesai';

-- 4. Backfill: enam milestone TAHAP_PROPOSAL per program aktif ------------------------------
INSERT INTO "milestones" ("id", "kind", "programId", "proposalStageMasterId", "title", "sortOrder", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, 'TAHAP_PROPOSAL', p."id", sm."id", sm."name", 100 + sm."order", now(), now()
FROM "programs" p
CROSS JOIN "stage_masters" sm
WHERE p."archivedAt" IS NULL AND sm."scope" = 'PROPOSAL';

-- 5. Batasan --------------------------------------------------------------------------------
ALTER TABLE "work_tasks" ALTER COLUMN "milestoneId" SET NOT NULL;

ALTER TABLE "milestones" ADD CONSTRAINT "milestones_kind_fields_check" CHECK (
  ("kind" = 'CUSTOM' AND "unitId" IS NOT NULL AND "targetDate" IS NOT NULL AND "programId" IS NULL)
  OR ("kind" = 'TAHAP_PROGRAM' AND "programId" IS NOT NULL AND ("stageScheduleId" IS NOT NULL OR "archivedAt" IS NOT NULL))
  OR ("kind" = 'TAHAP_PROPOSAL' AND "programId" IS NOT NULL AND "proposalStageMasterId" IS NOT NULL)
);
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_pic_requires_unit_check" CHECK ("unitId" IS NOT NULL OR "picUserId" IS NULL);
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_due_date_check" CHECK ("dueDate" IS NOT NULL OR "followsStage");

CREATE UNIQUE INDEX "milestones_stageScheduleId_key" ON "milestones"("stageScheduleId");
CREATE INDEX "milestones_programId_kind_archivedAt_idx" ON "milestones"("programId", "kind", "archivedAt");
CREATE UNIQUE INDEX "milestones_program_proposal_stage_active_key" ON "milestones"("programId", "proposalStageMasterId")
  WHERE "kind" = 'TAHAP_PROPOSAL' AND "archivedAt" IS NULL;

ALTER TABLE "milestones" ADD CONSTRAINT "milestones_programId_fkey" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_stageScheduleId_fkey" FOREIGN KEY ("stageScheduleId") REFERENCES "program_stage_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_proposalStageMasterId_fkey" FOREIGN KEY ("proposalStageMasterId") REFERENCES "stage_masters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "milestones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_picUserId_fkey" FOREIGN KEY ("picUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
