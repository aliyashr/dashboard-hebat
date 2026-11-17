-- Rencana kerja program (Program -> Milestone -> Sub-milestone -> Tugas). Murni aditif: tidak mengubah tabel lama.
-- CreateEnum
CREATE TYPE "ProgramTaskPriority" AS ENUM ('RENDAH', 'SEDANG', 'TINGGI');

-- CreateTable
CREATE TABLE "program_milestones" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "targetDate" DATE,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_sub_milestones" (
    "id" TEXT NOT NULL,
    "milestoneId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "targetDate" DATE,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_sub_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_tasks" (
    "id" TEXT NOT NULL,
    "subMilestoneId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "WorkTaskStatus" NOT NULL DEFAULT 'BELUM_MULAI',
    "priority" "ProgramTaskPriority" NOT NULL DEFAULT 'SEDANG',
    "startDate" DATE,
    "dueDate" DATE,
    "assignedUnitId" TEXT,
    "picUserId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_task_documents" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "uploadedById" TEXT,
    "archivedAt" TIMESTAMP(3),
    "archivedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "program_task_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "program_milestones_programId_archivedAt_sortOrder_idx" ON "program_milestones"("programId", "archivedAt", "sortOrder");

-- CreateIndex
CREATE INDEX "program_sub_milestones_milestoneId_archivedAt_sortOrder_idx" ON "program_sub_milestones"("milestoneId", "archivedAt", "sortOrder");

-- CreateIndex
CREATE INDEX "program_tasks_subMilestoneId_archivedAt_sortOrder_idx" ON "program_tasks"("subMilestoneId", "archivedAt", "sortOrder");

-- CreateIndex
CREATE INDEX "program_tasks_picUserId_archivedAt_idx" ON "program_tasks"("picUserId", "archivedAt");

-- CreateIndex
CREATE INDEX "program_tasks_assignedUnitId_idx" ON "program_tasks"("assignedUnitId");

-- CreateIndex
CREATE UNIQUE INDEX "program_task_documents_fileUrl_key" ON "program_task_documents"("fileUrl");

-- CreateIndex
CREATE INDEX "program_task_documents_taskId_archivedAt_idx" ON "program_task_documents"("taskId", "archivedAt");

-- AddForeignKey
ALTER TABLE "program_milestones" ADD CONSTRAINT "program_milestones_programId_fkey" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_milestones" ADD CONSTRAINT "program_milestones_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_milestones" ADD CONSTRAINT "program_milestones_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_sub_milestones" ADD CONSTRAINT "program_sub_milestones_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "program_milestones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_sub_milestones" ADD CONSTRAINT "program_sub_milestones_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_sub_milestones" ADD CONSTRAINT "program_sub_milestones_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_tasks" ADD CONSTRAINT "program_tasks_subMilestoneId_fkey" FOREIGN KEY ("subMilestoneId") REFERENCES "program_sub_milestones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_tasks" ADD CONSTRAINT "program_tasks_assignedUnitId_fkey" FOREIGN KEY ("assignedUnitId") REFERENCES "org_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_tasks" ADD CONSTRAINT "program_tasks_picUserId_fkey" FOREIGN KEY ("picUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_tasks" ADD CONSTRAINT "program_tasks_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_tasks" ADD CONSTRAINT "program_tasks_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_tasks" ADD CONSTRAINT "program_tasks_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_task_documents" ADD CONSTRAINT "program_task_documents_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "program_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_task_documents" ADD CONSTRAINT "program_task_documents_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_task_documents" ADD CONSTRAINT "program_task_documents_archivedById_fkey" FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
