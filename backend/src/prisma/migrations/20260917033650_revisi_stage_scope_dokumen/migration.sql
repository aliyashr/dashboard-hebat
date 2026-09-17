-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPERVISOR', 'UPDATER');

-- CreateEnum
CREATE TYPE "SumberDana" AS ENUM ('DAPT', 'DAPL');

-- CreateEnum
CREATE TYPE "ProgramFase" AS ENUM ('PERUMUSAN', 'BERJALAN', 'SELESAI');

-- CreateEnum
CREATE TYPE "OutputType" AS ENUM ('PATEN', 'PUBLIKASI_JURNAL', 'PROTOTIPE', 'LAINNYA');

-- CreateEnum
CREATE TYPE "TahapPencairan" AS ENUM ('TAHAP_1', 'TAHAP_2');

-- CreateEnum
CREATE TYPE "StatusPencairan" AS ENUM ('MENUNGGU_PENCAIRAN', 'VERIFIKASI_PMO', 'DIKEMBALIKAN_PMO', 'VERIFIKASI_LPDP', 'DIKEMBALIKAN_LPDP', 'CAIR_KE_PT', 'CAIR_KE_PENELITI');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('PROCESSING', 'SUCCESS', 'FAILED');

-- CreateEnum
CREATE TYPE "StageScope" AS ENUM ('PROGRAM', 'PROPOSAL');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('RAB', 'JUKNIS', 'KAK', 'LAINNYA');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('DRAFTING', 'REVIEWED', 'ACCEPTED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_imports" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "fileUrl" TEXT,
    "status" "ImportStatus" NOT NULL DEFAULT 'PROCESSING',
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "successRows" INTEGER NOT NULL DEFAULT 0,
    "failedRows" INTEGER NOT NULL DEFAULT 0,
    "errorLog" TEXT,
    "programId" TEXT,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_imports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stage_masters" (
    "id" SERIAL NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "scope" "StageScope" NOT NULL,

    CONSTRAINT "stage_masters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "perguruan_tinggis" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isPTNBH" BOOLEAN NOT NULL DEFAULT false,
    "province" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "perguruan_tinggis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "research_tags" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "research_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "direktorat" TEXT NOT NULL,
    "sumberDana" "SumberDana" NOT NULL,
    "tahunAnggaran" INTEGER NOT NULL,
    "fase" "ProgramFase" NOT NULL DEFAULT 'PERUMUSAN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "programs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_documents" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "type" "DocumentType" NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'DRAFTING',
    "fileUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "program_stage_schedules" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "stageMasterId" INTEGER NOT NULL,
    "plannedStart" TIMESTAMP(3) NOT NULL,
    "plannedEnd" TIMESTAMP(3) NOT NULL,
    "actualStart" TIMESTAMP(3),
    "actualEnd" TIMESTAMP(3),
    "isRevised" BOOLEAN NOT NULL DEFAULT false,
    "revisionReason" TEXT,
    "revisedAt" TIMESTAMP(3),
    "revisedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_stage_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposals" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "perguruanTinggiId" TEXT NOT NULL,
    "judulRiset" TEXT NOT NULL,
    "namaPeneliti" TEXT NOT NULL,
    "danaDisetujui" DECIMAL(18,2) NOT NULL,
    "abstrak" TEXT,
    "sourceRowData" JSONB,
    "importId" TEXT,
    "currentStageId" INTEGER NOT NULL,
    "currentStageEnteredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposal_stage_schedules" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "stageMasterId" INTEGER NOT NULL,
    "plannedStart" TIMESTAMP(3),
    "plannedEnd" TIMESTAMP(3) NOT NULL,
    "actualStart" TIMESTAMP(3),
    "actualEnd" TIMESTAMP(3),
    "isRevised" BOOLEAN NOT NULL DEFAULT false,
    "revisionReason" TEXT,
    "revisedAt" TIMESTAMP(3),
    "revisedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "proposal_stage_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposal_outputs" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "type" "OutputType" NOT NULL,
    "description" TEXT,

    CONSTRAINT "proposal_outputs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposal_tags" (
    "proposalId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "proposal_tags_pkey" PRIMARY KEY ("proposalId","tagId")
);

-- CreateTable
CREATE TABLE "proposal_stage_histories" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "stageMasterId" INTEGER NOT NULL,
    "enteredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exitedAt" TIMESTAMP(3),
    "movedById" TEXT,

    CONSTRAINT "proposal_stage_histories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pencairans" (
    "id" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "tahap" "TahapPencairan" NOT NULL,
    "jumlah" DECIMAL(18,2) NOT NULL,
    "status" "StatusPencairan" NOT NULL DEFAULT 'MENUNGGU_PENCAIRAN',
    "tanggalCair" TIMESTAMP(3),
    "catatan" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pencairans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "data_imports_status_idx" ON "data_imports"("status");

-- CreateIndex
CREATE INDEX "data_imports_programId_idx" ON "data_imports"("programId");

-- CreateIndex
CREATE UNIQUE INDEX "stage_masters_scope_order_key" ON "stage_masters"("scope", "order");

-- CreateIndex
CREATE UNIQUE INDEX "perguruan_tinggis_name_key" ON "perguruan_tinggis"("name");

-- CreateIndex
CREATE UNIQUE INDEX "research_tags_name_key" ON "research_tags"("name");

-- CreateIndex
CREATE INDEX "programs_sumberDana_idx" ON "programs"("sumberDana");

-- CreateIndex
CREATE INDEX "programs_fase_idx" ON "programs"("fase");

-- CreateIndex
CREATE INDEX "programs_tahunAnggaran_idx" ON "programs"("tahunAnggaran");

-- CreateIndex
CREATE UNIQUE INDEX "program_documents_programId_type_key" ON "program_documents"("programId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "program_stage_schedules_programId_stageMasterId_key" ON "program_stage_schedules"("programId", "stageMasterId");

-- CreateIndex
CREATE INDEX "proposals_programId_idx" ON "proposals"("programId");

-- CreateIndex
CREATE INDEX "proposals_currentStageId_idx" ON "proposals"("currentStageId");

-- CreateIndex
CREATE INDEX "proposals_importId_idx" ON "proposals"("importId");

-- CreateIndex
CREATE UNIQUE INDEX "proposal_stage_schedules_proposalId_stageMasterId_key" ON "proposal_stage_schedules"("proposalId", "stageMasterId");

-- CreateIndex
CREATE INDEX "proposal_stage_histories_proposalId_idx" ON "proposal_stage_histories"("proposalId");

-- CreateIndex
CREATE UNIQUE INDEX "pencairans_proposalId_tahap_key" ON "pencairans"("proposalId", "tahap");

-- AddForeignKey
ALTER TABLE "data_imports" ADD CONSTRAINT "data_imports_programId_fkey" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_imports" ADD CONSTRAINT "data_imports_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_documents" ADD CONSTRAINT "program_documents_programId_fkey" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_stage_schedules" ADD CONSTRAINT "program_stage_schedules_programId_fkey" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_stage_schedules" ADD CONSTRAINT "program_stage_schedules_stageMasterId_fkey" FOREIGN KEY ("stageMasterId") REFERENCES "stage_masters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program_stage_schedules" ADD CONSTRAINT "program_stage_schedules_revisedById_fkey" FOREIGN KEY ("revisedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_programId_fkey" FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_perguruanTinggiId_fkey" FOREIGN KEY ("perguruanTinggiId") REFERENCES "perguruan_tinggis"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_importId_fkey" FOREIGN KEY ("importId") REFERENCES "data_imports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposals" ADD CONSTRAINT "proposals_currentStageId_fkey" FOREIGN KEY ("currentStageId") REFERENCES "stage_masters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_stage_schedules" ADD CONSTRAINT "proposal_stage_schedules_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_stage_schedules" ADD CONSTRAINT "proposal_stage_schedules_stageMasterId_fkey" FOREIGN KEY ("stageMasterId") REFERENCES "stage_masters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_stage_schedules" ADD CONSTRAINT "proposal_stage_schedules_revisedById_fkey" FOREIGN KEY ("revisedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_outputs" ADD CONSTRAINT "proposal_outputs_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_tags" ADD CONSTRAINT "proposal_tags_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_tags" ADD CONSTRAINT "proposal_tags_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "research_tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_stage_histories" ADD CONSTRAINT "proposal_stage_histories_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_stage_histories" ADD CONSTRAINT "proposal_stage_histories_stageMasterId_fkey" FOREIGN KEY ("stageMasterId") REFERENCES "stage_masters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposal_stage_histories" ADD CONSTRAINT "proposal_stage_histories_movedById_fkey" FOREIGN KEY ("movedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pencairans" ADD CONSTRAINT "pencairans_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "proposals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pencairans" ADD CONSTRAINT "pencairans_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
