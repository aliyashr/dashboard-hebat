-- Login Google + PIN direktorat (25 November 2026). Ditulis manual: tidak menyentuh regulation_embeddings
-- maupun index user_permissions.

-- Akun Google yang dibuat sendiri dan belum bergabung ke direktorat.
ALTER TABLE "users" ADD COLUMN "pendingJoin" BOOLEAN NOT NULL DEFAULT false;

-- PIN bergabung per unit DIREKTORAT (hash bcrypt).
CREATE TABLE "unit_join_pins" (
    "unitId" TEXT NOT NULL,
    "pinHash" TEXT NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "unit_join_pins_pkey" PRIMARY KEY ("unitId")
);

ALTER TABLE "unit_join_pins" ADD CONSTRAINT "unit_join_pins_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "org_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;
