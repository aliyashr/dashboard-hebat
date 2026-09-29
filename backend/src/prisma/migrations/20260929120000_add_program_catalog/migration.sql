CREATE TYPE "CatalogPublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TYPE "ProgramCatalogItemType" AS ENUM ('OBJECTIVE', 'OUTPUT', 'REQUIREMENT');

ALTER TABLE "program_stage_schedules"
ADD COLUMN "applicationOpensAt" TIMESTAMP(3);

ALTER TABLE "program_stage_schedules" ADD CONSTRAINT "program_stage_schedules_application_opens_at_check"
CHECK (
    "applicationOpensAt" IS NULL
    OR ("plannedStart" <= "applicationOpensAt" AND "applicationOpensAt" <= "plannedEnd")
);

CREATE INDEX "program_stage_schedules_stageMasterId_plannedStart_plannedEnd_idx"
ON "program_stage_schedules"("stageMasterId", "plannedStart", "plannedEnd");

CREATE TABLE "program_catalogs" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "publicationStatus" "CatalogPublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "summary" TEXT,
    "fundingDescription" TEXT,
    "durationDescription" TEXT,
    "applicationChannel" TEXT,
    "applicationUrl" TEXT,
    "guideUrl" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "program_catalogs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "program_catalogs_published_at_check" CHECK (
        "publicationStatus" <> 'PUBLISHED' OR "publishedAt" IS NOT NULL
    )
);

CREATE TABLE "program_catalog_items" (
    "id" TEXT NOT NULL,
    "catalogId" TEXT NOT NULL,
    "type" "ProgramCatalogItemType" NOT NULL,
    "content" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "program_catalog_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "program_catalogs_programId_key" ON "program_catalogs"("programId");

CREATE INDEX "program_catalogs_publicationStatus_idx"
ON "program_catalogs"("publicationStatus");

CREATE UNIQUE INDEX "program_catalog_items_catalogId_type_sortOrder_key"
ON "program_catalog_items"("catalogId", "type", "sortOrder");

ALTER TABLE "program_catalogs" ADD CONSTRAINT "program_catalogs_programId_fkey"
FOREIGN KEY ("programId") REFERENCES "programs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "program_catalog_items" ADD CONSTRAINT "program_catalog_items_catalogId_fkey"
FOREIGN KEY ("catalogId") REFERENCES "program_catalogs"("id") ON DELETE CASCADE ON UPDATE CASCADE;