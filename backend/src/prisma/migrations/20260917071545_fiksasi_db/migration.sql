-- AlterTable
ALTER TABLE "programs" ADD COLUMN     "currentStageEnteredAt" TIMESTAMP(3),
ADD COLUMN     "currentStageId" INTEGER;

-- CreateTable
CREATE TABLE "program_stage_histories" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "stageMasterId" INTEGER NOT NULL,
    "enteredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exitedAt" TIMESTAMP(3),
    "movedById" TEXT,

    CONSTRAINT "program_stage_histories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "program_stage_histories_programId_idx" ON "program_stage_histories"("programId");

-- CreateIndex
CREATE INDEX "programs_currentStageId_idx" ON "programs"("currentStageId");

-- AddForeignKey
ALTER TABLE "program_stage_histories" ADD CONSTRAINT "program_stage_histories_programId_fkey" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_stage_histories" ADD CONSTRAINT "program_stage_histories_stageMasterId_fkey" FOREIGN KEY ("stageMasterId") REFERENCES "stage_masters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_stage_histories" ADD CONSTRAINT "program_stage_histories_movedById_fkey" FOREIGN KEY ("movedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programs" ADD CONSTRAINT "programs_currentStageId_fkey" FOREIGN KEY ("currentStageId") REFERENCES "stage_masters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
