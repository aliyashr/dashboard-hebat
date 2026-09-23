-- CreateTable
CREATE TABLE "stage_documents" (
    "id" TEXT NOT NULL,
    "stageScheduleId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stage_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stage_documents_stageScheduleId_key" ON "stage_documents"("stageScheduleId");

-- AddForeignKey
ALTER TABLE "stage_documents" ADD CONSTRAINT "stage_documents_stageScheduleId_fkey"
FOREIGN KEY ("stageScheduleId") REFERENCES "program_stage_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
