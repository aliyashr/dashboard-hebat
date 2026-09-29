CREATE TYPE "CatalogOrganizer" AS ENUM ('RISBANG', 'BRIN');

CREATE TABLE "program_catalog_categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "program_catalog_categories_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "program_catalogs"
ADD COLUMN "organizer" "CatalogOrganizer",
ADD COLUMN "organizerUnit" TEXT,
ADD COLUMN "categoryId" TEXT;

CREATE UNIQUE INDEX "program_catalog_categories_name_key"
ON "program_catalog_categories"("name");

CREATE UNIQUE INDEX "program_catalog_categories_slug_key"
ON "program_catalog_categories"("slug");

CREATE INDEX "program_catalog_categories_isActive_sortOrder_idx"
ON "program_catalog_categories"("isActive", "sortOrder");

CREATE INDEX "program_catalogs_organizer_idx"
ON "program_catalogs"("organizer");

CREATE INDEX "program_catalogs_categoryId_idx"
ON "program_catalogs"("categoryId");

ALTER TABLE "program_catalogs" ADD CONSTRAINT "program_catalogs_categoryId_fkey"
FOREIGN KEY ("categoryId") REFERENCES "program_catalog_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "program_catalog_categories" ("id", "name", "slug", "sortOrder") VALUES
    ('00000000-0000-4000-8000-000000000001', 'Fundamental', 'fundamental', 1),
    ('00000000-0000-4000-8000-000000000002', 'Kerja Sama', 'kerja-sama', 2),
    ('00000000-0000-4000-8000-000000000003', 'Pusat Riset', 'pusat-riset', 3),
    ('00000000-0000-4000-8000-000000000004', 'Pengabdian', 'pengabdian', 4),
    ('00000000-0000-4000-8000-000000000005', 'Hilirisasi', 'hilirisasi', 5),
    ('00000000-0000-4000-8000-000000000006', 'Start-Up', 'start-up', 6),
    ('00000000-0000-4000-8000-000000000007', 'Talenta', 'talenta', 7);