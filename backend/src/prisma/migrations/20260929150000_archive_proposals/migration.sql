ALTER TABLE "proposals"
ADD COLUMN "archivedAt" TIMESTAMP(3),
ADD COLUMN "archivedById" TEXT;

CREATE INDEX "proposals_archivedAt_idx" ON "proposals"("archivedAt");

ALTER TABLE "proposals" ADD CONSTRAINT "proposals_archivedById_fkey"
FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;