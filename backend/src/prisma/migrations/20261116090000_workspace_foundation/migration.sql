-- =============================================================================
-- Risbang Workspace, Tahap 0: fondasi
-- Satu-satunya migration untuk semua tabel baru jalur A sampai F
-- (docs/risbang-workspace/ARSITEKTUR.md bagian 3). Jalur paralel tidak boleh menambah migration.
-- =============================================================================

-- CreateEnum
CREATE TYPE "OrgUnitType" AS ENUM ('DITJEN', 'DIREKTORAT', 'SEKRETARIAT', 'SUBDIREKTORAT', 'BAGIAN', 'SUBBAGIAN', 'TIM');

-- CreateEnum
CREATE TYPE "UnitMemberRole" AS ENUM ('PIMPINAN', 'KOORDINATOR', 'ANGGOTA');

-- CreateEnum
CREATE TYPE "AppPermission" AS ENUM ('PROGRAM_VIEW', 'PROGRAM_MANAGE', 'PROGRAM_STAGE_UPDATE', 'PROPOSAL_UPLOAD', 'PROPOSAL_STAGE_UPDATE', 'PENCAIRAN_UPDATE', 'KNOWLEDGE_VIEW');

-- CreateEnum
CREATE TYPE "WorkTaskStatus" AS ENUM ('BELUM_MULAI', 'BERJALAN', 'SELESAI');

-- CreateEnum
CREATE TYPE "EditPolicy" AS ENUM ('KOORDINATOR', 'SEMUA_ANGGOTA');

-- CreateEnum
CREATE TYPE "LinkPlatform" AS ENUM ('GOOGLE_DOCS', 'GOOGLE_SHEETS', 'GOOGLE_SLIDES', 'GOOGLE_DRIVE', 'GOOGLE_FORMS', 'CANVA', 'LAINNYA');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "isSystemAdmin" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "role" DROP NOT NULL;

-- CreateTable
CREATE TABLE "org_units" (
    "id" TEXT NOT NULL,
    "parentId" TEXT,
    "type" "OrgUnitType" NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "direktoratCode" "OperatorDirektorat",
    "hasWorkspace" BOOLEAN NOT NULL DEFAULT false,
    "taskCreatePolicy" "EditPolicy" NOT NULL DEFAULT 'SEMUA_ANGGOTA',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "org_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_memberships" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "role" "UnitMemberRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "unit_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_permissions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "permission" "AppPermission" NOT NULL,
    "scopeDirektorat" "OperatorDirektorat",
    "grantedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "unitId" TEXT,
    "direktorat" TEXT,
    "programId" TEXT,
    "summary" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "milestones" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "targetDate" DATE NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_tasks" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "milestoneId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "picUserId" TEXT NOT NULL,
    "dueDate" DATE,
    "status" "WorkTaskStatus" NOT NULL DEFAULT 'BELUM_MULAI',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "work_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_task_supporters" (
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_task_supporters_pkey" PRIMARY KEY ("taskId","userId")
);

-- CreateTable
CREATE TABLE "work_link_groups" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "editPolicy" "EditPolicy" NOT NULL DEFAULT 'KOORDINATOR',
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "work_link_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_links" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "groupId" TEXT,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "description" TEXT,
    "platform" "LinkPlatform" NOT NULL DEFAULT 'LAINNYA',
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "editPolicy" "EditPolicy",
    "createdById" TEXT NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "work_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "org_units_code_key" ON "org_units"("code");

-- CreateIndex
CREATE UNIQUE INDEX "org_units_direktoratCode_key" ON "org_units"("direktoratCode");

-- CreateIndex
CREATE INDEX "org_units_parentId_sortOrder_idx" ON "org_units"("parentId", "sortOrder");

-- CreateIndex
CREATE INDEX "unit_memberships_unitId_role_idx" ON "unit_memberships"("unitId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "unit_memberships_userId_unitId_key" ON "unit_memberships"("userId", "unitId");

-- CreateIndex
CREATE INDEX "user_permissions_userId_idx" ON "user_permissions"("userId");

-- CreateIndex
CREATE INDEX "activity_logs_createdAt_idx" ON "activity_logs"("createdAt");

-- CreateIndex
CREATE INDEX "activity_logs_unitId_createdAt_idx" ON "activity_logs"("unitId", "createdAt");

-- CreateIndex
CREATE INDEX "activity_logs_direktorat_createdAt_idx" ON "activity_logs"("direktorat", "createdAt");

-- CreateIndex
CREATE INDEX "activity_logs_entityType_entityId_idx" ON "activity_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "activity_logs_actorId_createdAt_idx" ON "activity_logs"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "milestones_unitId_archivedAt_targetDate_idx" ON "milestones"("unitId", "archivedAt", "targetDate");

-- CreateIndex
CREATE INDEX "work_tasks_unitId_archivedAt_sortOrder_idx" ON "work_tasks"("unitId", "archivedAt", "sortOrder");

-- CreateIndex
CREATE INDEX "work_tasks_picUserId_archivedAt_dueDate_idx" ON "work_tasks"("picUserId", "archivedAt", "dueDate");

-- CreateIndex
CREATE INDEX "work_tasks_milestoneId_idx" ON "work_tasks"("milestoneId");

-- CreateIndex
CREATE INDEX "work_task_supporters_userId_idx" ON "work_task_supporters"("userId");

-- CreateIndex
CREATE INDEX "work_link_groups_unitId_archivedAt_sortOrder_idx" ON "work_link_groups"("unitId", "archivedAt", "sortOrder");

-- CreateIndex
CREATE INDEX "work_links_unitId_archivedAt_isPinned_sortOrder_idx" ON "work_links"("unitId", "archivedAt", "isPinned", "sortOrder");

-- AddForeignKey
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_memberships" ADD CONSTRAINT "unit_memberships_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_memberships" ADD CONSTRAINT "unit_memberships_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "milestones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_picUserId_fkey" FOREIGN KEY ("picUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_task_supporters" ADD CONSTRAINT "work_task_supporters_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "work_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_task_supporters" ADD CONSTRAINT "work_task_supporters_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_link_groups" ADD CONSTRAINT "work_link_groups_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_link_groups" ADD CONSTRAINT "work_link_groups_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_links" ADD CONSTRAINT "work_links_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_links" ADD CONSTRAINT "work_links_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "work_link_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_links" ADD CONSTRAINT "work_links_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_links" ADD CONSTRAINT "work_links_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- -----------------------------------------------------------------------------
-- Unik (userId, permission, scopeDirektorat) dengan NULL (= semua) dianggap sama.
-- Prisma tidak bisa menyatakan NULLS NOT DISTINCT, jadi ditulis manual (PostgreSQL 15+).
-- -----------------------------------------------------------------------------
CREATE UNIQUE INDEX "user_permissions_userId_permission_scopeDirektorat_key"
  ON "user_permissions" ("userId", "permission", "scopeDirektorat") NULLS NOT DISTINCT;

-- -----------------------------------------------------------------------------
-- Pemetaan role lama ke permission (ARSITEKTUR.md 4.5). Idempoten.
--   UPDATER    -> PROGRAM_VIEW, PROGRAM_MANAGE, PROGRAM_STAGE_UPDATE, PROPOSAL_UPLOAD,
--                 PROPOSAL_STAGE_UPDATE, PENCAIRAN_UPDATE (semua direktorat) + KNOWLEDGE_VIEW
--   OPERATOR D -> PROGRAM_VIEW, PROGRAM_MANAGE, PROGRAM_STAGE_UPDATE (cakupan D)
--   SUPERVISOR -> PROGRAM_VIEW (semua) + KNOWLEDGE_VIEW
-- -----------------------------------------------------------------------------
INSERT INTO "user_permissions" ("id", "userId", "permission", "scopeDirektorat", "createdAt")
SELECT gen_random_uuid()::text, u."id", p.perm::"AppPermission", NULL, CURRENT_TIMESTAMP
FROM "users" u
CROSS JOIN (VALUES ('PROGRAM_VIEW'), ('PROGRAM_MANAGE'), ('PROGRAM_STAGE_UPDATE'), ('PROPOSAL_UPLOAD'),
                   ('PROPOSAL_STAGE_UPDATE'), ('PENCAIRAN_UPDATE'), ('KNOWLEDGE_VIEW')) AS p(perm)
WHERE u."role" = 'UPDATER'
ON CONFLICT DO NOTHING;

INSERT INTO "user_permissions" ("id", "userId", "permission", "scopeDirektorat", "createdAt")
SELECT gen_random_uuid()::text, u."id", p.perm::"AppPermission", u."operatorDirektorat", CURRENT_TIMESTAMP
FROM "users" u
CROSS JOIN (VALUES ('PROGRAM_VIEW'), ('PROGRAM_MANAGE'), ('PROGRAM_STAGE_UPDATE')) AS p(perm)
WHERE u."role" = 'OPERATOR' AND u."operatorDirektorat" IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO "user_permissions" ("id", "userId", "permission", "scopeDirektorat", "createdAt")
SELECT gen_random_uuid()::text, u."id", p.perm::"AppPermission", NULL, CURRENT_TIMESTAMP
FROM "users" u
CROSS JOIN (VALUES ('PROGRAM_VIEW'), ('KNOWLEDGE_VIEW')) AS p(perm)
WHERE u."role" = 'SUPERVISOR'
ON CONFLICT DO NOTHING;
