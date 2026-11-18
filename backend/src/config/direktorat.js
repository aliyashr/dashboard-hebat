// Daftar direktorat pemilik program. Satu-satunya sumber: enum Prisma `OperatorDirektorat`
// (backend/src/prisma/schema/schema.prisma). Nama lengkap direktorat ada di tabel OrgUnit (direktoratCode).
const { OperatorDirektorat } = require('@prisma/client');

/** Urutan mengikuti deklarasi enum di schema (DPPM, DHK, DBTPP). */
const DIREKTORATS = Object.freeze(Object.values(OperatorDirektorat));

const isDirektorat = (value) => DIREKTORATS.includes(value);

module.exports = { DIREKTORATS, isDirektorat };
