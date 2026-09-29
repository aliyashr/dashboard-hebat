ALTER TABLE "programs"
ADD COLUMN "archivedAt" TIMESTAMP(3),
ADD COLUMN "archivedById" TEXT;

CREATE INDEX "programs_archivedAt_idx" ON "programs"("archivedAt");

ALTER TABLE "programs" ADD CONSTRAINT "programs_archivedById_fkey"
FOREIGN KEY ("archivedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;