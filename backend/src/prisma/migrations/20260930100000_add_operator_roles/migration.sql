CREATE TYPE "OperatorDirektorat" AS ENUM ('DPPM', 'DHK', 'DBTPP');

ALTER TYPE "Role" ADD VALUE 'OPERATOR';

ALTER TABLE "users"
ADD COLUMN "operatorDirektorat" "OperatorDirektorat";

ALTER TABLE "users" ADD CONSTRAINT "users_operator_directorate_role_check"
CHECK (
	("role" = 'OPERATOR' AND "operatorDirektorat" IS NOT NULL)
	OR ("role" <> 'OPERATOR' AND "operatorDirektorat" IS NULL)
);