// File: onboarding.services.js
// Bergabung ke direktorat dengan PIN untuk akun Google baru (docs/risbang-workspace/selesai/login-google-pin.md).
// - Akun Google yang belum terdaftar dibuat dengan pendingJoin = true (auth.service.js) dan diblokir dari data
//   oleh verifyToken sampai bergabung.
// - Pengguna memasukkan PIN; direktorat (DPPM/DHK/DBTPP) dikenali dari PIN (PIN unik per direktorat), lalu
//   memilih satu tim di direktorat itu dan menjadi ANGGOTA. Hak ubah program dan ruang kerja mengikuti model akses biasa (buildAccessContext).
// - PIN hanya disimpan sebagai hash bcrypt di unit_join_pins; diatur admin.
const bcrypt = require('bcryptjs');
const prisma = require('../../config/prisma');
const { logActivity } = require('../../lib/activityLog');
const { DIREKTORATS } = require('../../config/direktorat');

const PIN_PATTERN = /^\d{5}$/;
const MAX_FAILURES_PER_USER = 5;
const MAX_FAILURES_PER_IP = 20;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map(); // 'u:<userId>' | 'ip:<ip>' -> { count, firstAt }

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeDirektorat(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!DIREKTORATS.includes(code)) throw httpError(400, 'Direktorat tidak valid.');
  return code;
}

// ---------------------------------------------------------------------------
// Pembatas percobaan PIN (di memori proses): per akun dan per IP, agar PIN tidak bisa ditebak
// dengan membuat banyak akun Google.
// ---------------------------------------------------------------------------
function limitKeys(actor) {
  return [[`u:${actor.userId}`, MAX_FAILURES_PER_USER], [`ip:${actor.ip || '-'}`, MAX_FAILURES_PER_IP]];
}

function assertNotLocked(actor) {
  const now = Date.now();
  for (const [key, max] of limitKeys(actor)) {
    const entry = failures.get(key);
    if (!entry) continue;
    if (now - entry.firstAt >= WINDOW_MS) {
      failures.delete(key);
      continue;
    }
    if (entry.count >= max) {
      const minutes = Math.ceil((WINDOW_MS - (now - entry.firstAt)) / 60000);
      throw httpError(429, `Terlalu banyak PIN salah. Coba lagi dalam ${minutes} menit.`);
    }
  }
}

function recordFailure(actor) {
  const now = Date.now();
  for (const [key] of limitKeys(actor)) {
    const entry = failures.get(key);
    if (!entry || now - entry.firstAt >= WINDOW_MS) failures.set(key, { count: 1, firstAt: now });
    else entry.count += 1;
  }
}

function resetFailures() {
  failures.clear();
}

// ---------------------------------------------------------------------------
// Data direktorat
// ---------------------------------------------------------------------------
async function getDirektoratUnits() {
  const units = await prisma.orgUnit.findMany({
    where: { isActive: true, type: 'DIREKTORAT', direktoratCode: { in: DIREKTORATS } },
    select: { id: true, name: true, direktoratCode: true, sortOrder: true, joinPin: { select: { updatedAt: true } } },
  });
  // Urutan resmi direktorat (config/direktorat.js), bukan sortOrder unit yang bisa sama.
  return units.sort((a, b) => DIREKTORATS.indexOf(a.direktoratCode) - DIREKTORATS.indexOf(b.direktoratCode));
}

/** Tim aktif (punya ruang kerja) di bawah satu direktorat, termasuk cucu. */
async function getTeamsUnder(direktoratUnitId) {
  const all = await prisma.orgUnit.findMany({
    where: { isActive: true },
    select: { id: true, parentId: true, name: true, type: true, hasWorkspace: true, sortOrder: true },
    orderBy: { sortOrder: 'asc' },
  });
  const childrenOf = new Map();
  for (const u of all) {
    if (!childrenOf.has(u.parentId)) childrenOf.set(u.parentId, []);
    childrenOf.get(u.parentId).push(u);
  }
  const out = [];
  const stack = [...(childrenOf.get(direktoratUnitId) || [])].reverse();
  while (stack.length) {
    const unit = stack.pop();
    if (unit.hasWorkspace) out.push({ id: unit.id, name: unit.name, type: unit.type });
    stack.push(...[...(childrenOf.get(unit.id) || [])].reverse());
  }
  return out;
}

async function findDirektoratUnit(code) {
  const unit = await prisma.orgUnit.findFirst({
    where: { isActive: true, type: 'DIREKTORAT', direktoratCode: code },
    select: { id: true, name: true, direktoratCode: true, joinPin: { select: { pinHash: true } } },
  });
  if (!unit) throw httpError(404, 'Direktorat tidak ditemukan.');
  return unit;
}

/** Akun harus masih menunggu PIN; selain itu 409 (sudah tergabung atau dikelola admin). */
async function assertJoinRequired(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, pendingJoin: true, isSystemAdmin: true, _count: { select: { memberships: true } } },
  });
  if (!user) throw httpError(401, 'Akun tidak ditemukan. Silakan login kembali.');
  if (!user.pendingJoin || user.isSystemAdmin || user._count.memberships > 0) {
    throw httpError(409, 'Akun sudah tergabung ke direktorat.');
  }
  return user;
}

/** Unit direktorat aktif yang PIN-nya sama dengan `pin`, atau null. */
async function findUnitByPin(pin, { exceptUnitId } = {}) {
  const units = await prisma.orgUnit.findMany({
    where: { isActive: true, type: 'DIREKTORAT', direktoratCode: { in: DIREKTORATS }, joinPin: { isNot: null }, ...(exceptUnitId ? { id: { not: exceptUnitId } } : {}) },
    select: { id: true, name: true, direktoratCode: true, joinPin: { select: { pinHash: true } } },
  });
  for (const unit of units) {
    if (await bcrypt.compare(pin, unit.joinPin.pinHash)) return unit;
  }
  return null;
}

/**
 * Cocokkan PIN. Tanpa `code`, direktorat dikenali dari PIN (alur halaman Gabung); dengan `code`, PIN harus milik
 * direktorat itu. PIN salah dicatat pembatas percobaan.
 */
async function checkPin(actor, code, pin) {
  assertNotLocked(actor);
  const valid = typeof pin === 'string' && PIN_PATTERN.test(pin);
  let unit = null;
  if (code) {
    unit = await findDirektoratUnit(code);
    if (!unit.joinPin) throw httpError(403, 'PIN direktorat ini belum diaktifkan admin. Hubungi admin.');
    if (!(valid && (await bcrypt.compare(pin, unit.joinPin.pinHash)))) unit = null;
  } else if (valid) {
    unit = await findUnitByPin(pin);
  }
  if (!unit) {
    recordFailure(actor);
    throw httpError(403, 'PIN salah.');
  }
  return unit;
}

const optionalDirektorat = (value) => (value === undefined || value === null || value === '' ? null : normalizeDirektorat(value));

/** Nama tampilan opsional saat bergabung (2-120 karakter). */
function normalizeName(value) {
  if (value === undefined || value === null) return null;
  const name = String(value).trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 120) throw httpError(400, 'Nama harus 2 sampai 120 karakter.');
  return name;
}

// ---------------------------------------------------------------------------
// Alur pengguna
// ---------------------------------------------------------------------------
/** GET /api/onboarding/options */
async function getOptions(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { pendingJoin: true, isSystemAdmin: true, _count: { select: { memberships: true } } },
  });
  const joinRequired = Boolean(user?.pendingJoin) && !user.isSystemAdmin && user._count.memberships === 0;
  const units = await getDirektoratUnits();
  return {
    join_required: joinRequired,
    direktorats: units.map((u) => ({ code: u.direktoratCode, name: u.name, pin_active: Boolean(u.joinPin) })),
  };
}

/** POST /api/onboarding/verify { pin, direktorat? } -> direktorat pemilik PIN + daftar tim */
async function verifyPin(actor, body = {}) {
  await assertJoinRequired(actor.userId);
  const unit = await checkPin(actor, optionalDirektorat(body.direktorat), body.pin);
  const teams = await getTeamsUnder(unit.id);
  return { direktorat: unit.direktoratCode, direktorat_name: unit.name, teams };
}

/** POST /api/onboarding/join { pin, unitId, name?, direktorat? } */
async function join(actor, body = {}) {
  const { userId } = actor;
  const user = await assertJoinRequired(userId);
  const name = normalizeName(body.name);
  const unit = await checkPin(actor, optionalDirektorat(body.direktorat), body.pin);
  const code = unit.direktoratCode;
  const teams = await getTeamsUnder(unit.id);
  const team = teams.find((t) => t.id === String(body.unitId || ''));
  if (!team) throw httpError(400, 'Pilih tim di direktorat ini.');

  await prisma.$transaction([
    prisma.unitMembership.create({ data: { userId, unitId: team.id, role: 'ANGGOTA' } }),
    prisma.user.update({ where: { id: userId }, data: { pendingJoin: false, ...(name ? { name } : {}) } }),
  ]);
  failures.delete(`u:${userId}`);
  await logActivity({
    actorId: userId,
    action: 'org.member.join',
    entityType: 'OrgUnit',
    entityId: team.id,
    unitId: team.id,
    summary: `bergabung ke ${team.name} (${code}) dengan PIN direktorat`,
    metadata: { via: 'google_pin', userName: name || user.name },
  });
  return { unit_id: team.id, unit_name: team.name, direktorat: code };
}

// ---------------------------------------------------------------------------
// Pengaturan PIN (admin)
// ---------------------------------------------------------------------------
/** GET /api/onboarding/pins */
async function listPins() {
  const units = await getDirektoratUnits();
  return units.map((u) => ({
    direktorat: u.direktoratCode,
    unit_id: u.id,
    name: u.name,
    pin_active: Boolean(u.joinPin),
    updated_at: u.joinPin ? u.joinPin.updatedAt.toISOString() : null,
  }));
}

/** PUT /api/onboarding/pins/:direktorat { pin } ; pin null/'' = nonaktifkan */
async function setPin(adminId, direktorat, body = {}) {
  const code = normalizeDirektorat(direktorat);
  const unit = await findDirektoratUnit(code);
  const raw = body.pin;
  if (raw === null || raw === undefined || raw === '') {
    await prisma.unitJoinPin.deleteMany({ where: { unitId: unit.id } });
    await logActivity({ actorId: adminId, action: 'org.join_pin.disable', entityType: 'OrgUnit', entityId: unit.id, unitId: unit.id, summary: `menonaktifkan PIN bergabung ${code}` });
    return { direktorat: code, pin_active: false };
  }
  const pin = String(raw).trim();
  if (!PIN_PATTERN.test(pin)) throw httpError(400, 'PIN harus tepat 5 digit angka.');
  // Direktorat dikenali dari PIN, jadi PIN tidak boleh sama dengan PIN direktorat lain.
  if (await findUnitByPin(pin, { exceptUnitId: unit.id })) throw httpError(400, 'PIN ini sudah dipakai direktorat lain. Gunakan PIN berbeda.');
  const pinHash = await bcrypt.hash(pin, 10);
  await prisma.unitJoinPin.upsert({
    where: { unitId: unit.id },
    create: { unitId: unit.id, pinHash, updatedById: adminId },
    update: { pinHash, updatedById: adminId },
  });
  await logActivity({ actorId: adminId, action: 'org.join_pin.update', entityType: 'OrgUnit', entityId: unit.id, unitId: unit.id, summary: `mengganti PIN bergabung ${code}` });
  return { direktorat: code, pin_active: true };
}

module.exports = { getOptions, verifyPin, join, listPins, setPin, resetFailures, PIN_PATTERN };
