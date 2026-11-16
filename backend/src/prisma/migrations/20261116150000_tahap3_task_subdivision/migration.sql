-- Tahap 3: subdivisi opsional pada tugas Kerja Tim (permintaan Jalur A, docs/risbang-workspace/permintaan/tahap-0.md).
-- Satu-satunya migration Tahap 3. Aditif: kolom nullable + index + FK, tidak mengubah data yang ada.

-- AlterTable
ALTER TABLE "work_tasks" ADD COLUMN "subdivisionId" TEXT;

-- CreateIndex
CREATE INDEX "work_tasks_subdivisionId_idx" ON "work_tasks"("subdivisionId");

-- AddForeignKey
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_subdivisionId_fkey" FOREIGN KEY ("subdivisionId") REFERENCES "org_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;
