-- Sinkronisasi schema.prisma dengan database:
-- 1. Kolom tahapan kustom pada program_stage_schedules (sebelumnya hanya ada di schema)
-- 2. stageMasterId menjadi opsional untuk tahapan kustom
-- 3. Pagu & deskripsi program

-- AlterTable
ALTER TABLE "programs" ADD COLUMN "pagu" DECIMAL(18,2),
ADD COLUMN "deskripsi" TEXT;

-- AlterTable
ALTER TABLE "program_stage_schedules" ALTER COLUMN "stageMasterId" DROP NOT NULL,
ADD COLUMN "isCustom" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "customName" TEXT,
ADD COLUMN "customCategory" TEXT,
ADD COLUMN "customOrder" INTEGER;

-- DropForeignKey / AddForeignKey (relasi opsional -> ON DELETE SET NULL)
ALTER TABLE "program_stage_schedules" DROP CONSTRAINT "program_stage_schedules_stageMasterId_fkey";
ALTER TABLE "program_stage_schedules" ADD CONSTRAINT "program_stage_schedules_stageMasterId_fkey" FOREIGN KEY ("stageMasterId") REFERENCES "stage_masters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
