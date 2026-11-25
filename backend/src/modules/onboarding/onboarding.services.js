// File: onboarding.services.js
// Bergabung dengan PIN untuk akun Google baru (docs/risbang-workspace/selesai/login-google-pin.md).
// - Akun Google yang belum terdaftar dibuat dengan pendingJoin = true (auth.service.js) dan diblokir dari data
//   oleh verifyToken sampai bergabung.
// - Pengguna memasukkan PIN; sasaran dikenali dari PIN (PIN unik antar sasaran):
//     DPPM / DHK / DBTPP  -> pilih tim di direktorat itu, menjadi ANGGOTA (ubah program direktorat sendiri)
//     SETDITJEN           -> pilih tim di Sekretariat, menjadi ANGGOTA (ubah semua program)
//     ADMIN               -> menjadi Administrator (isSystemAdmin), tanpa tim
//   Hak akses selanjutnya mengikuti model akses biasa (buildAccessContext).
// - PIN hanya disimpan sebagai hash bcrypt di unit_join_pins (unit DIREKTORAT, SEKRETARIAT, atau DITJEN untuk ADMIN).
const bcrypt = require('bcryptjs');
const prisma = require('../../config/prisma');
const { logActivity } = require('../../lib/activityLog');
const { DIREKTORATS } = require('../../config/direktorat');

const PIN_PATTERN = /^\d{5}$/;
const MAX_FAILURES_PER_USER = 5;
const MAX_FAILURES_PER_IP = 20;
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map(); // 'u:<userId>' | 'ip:<ip>' -> { count, firstAt }

/** Sasaran PIN, urutan tampil. */
const TARGET_CODES = [...DIREKTORATS, 'SETDITJEN', 'ADMIN'];
const TARGET_LABELS = { SETDITJEN: 'Setditjen', ADMIN: 'Admin' };

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeTarget(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!TARGET_CODES.includes(code)) throw httpError(400, 'Sasaran PIN tidak valid.');
  return code;
}

const optionalTarget = (value) => (value === undefined || value === null || value === '' ? null : normalizeTarget(value));

/** Nama tampilan opsional saat bergabung (2-120 karakter). */
function normalizeName(value) {
  if (value === undefined || value === null) return null;
  const name = String(value).trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 120) throw httpError(400, 'Nama harus 2 sampai 120 karakter.');
  return name;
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
// Unit sasaran PIN
// ---------------------------------------------------------------------------
const targetCodeOf = (unit) => unit.direktoratCode || (unit.type === 'SEKRETARIAT' ? 'SETDITJEN' : unit.type === 'DITJEN' ? 'ADMIN' : null);

/** Unit aktif yang bisa memegang PIN, diberi `code`, terurut TARGET_CODES. */
async function getTargetUnits({ withHash = false } = {}) {
  const units = await prisma.orgUnit.findMany({
    where: {
      isActive: true,
      OR: [
        { type: 'DIREKTORAT', direktoratCode: { in: DIREKTORATS } },
        { type: 'SEKRETARIAT' },
        { type: 'DITJEN', parentId: null },
      ],
    },
    select: {
      id: true,
      name: true,
      type: true,
      direktoratCode: true,
      sortOrder: true,
      joinPin: { select: { updatedAt: true, ...(withHash ? { pinHash: true } : {}) } },
    },
    orderBy: { sortOrder: 'asc' },
  });
  const seen = new Set();
  return units
    .map((u) => ({ ...u, code: targetCodeOf(u) }))
    .filter((u) => u.code && !seen.has(u.code) && seen.add(u.code))
    .sort((a, b) => TARGET_CODES.indexOf(a.code) - TARGET_CODES.indexOf(b.code));
}

async function findTargetUnit(code, options) {
  const unit = (await getTargetUnits(options)).find((u) => u.code === code);
  if (!unit) throw httpError(404, 'Unit untuk PIN ini tidak ditemukan.');
  return unit;
}

/** Unit sasaran yang PIN-nya sama dengan `pin`, atau null. */
async function findUnitByPin(pin, { exceptUnitId } = {}) {
  const units = (await getTargetUnits({ withHash: true })).filter((u) => u.joinPin && u.id !== exceptUnitId);
  for (const unit of units) {
    if (await bcrypt.compare(pin, unit.joinPin.pinHash)) return unit;
  }
  return null;
}

/** Tim aktif (punya ruang kerja) di bawah satu unit, termasuk cucu. */
async function getTeamsUnder(rootUnitId) {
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
  const stack = [...(childrenOf.get(rootUnitId) || [])].reverse();
  while (stack.length) {
    const unit = stack.pop();
    if (unit.hasWorkspace) out.push({ id: unit.id, name: unit.name, type: unit.type });
    stack.push(...[...(childrenOf.get(unit.id) || [])].reverse());
  }
  return out;
}

/** Akun harus masih menunggu PIN; selain itu 409 (sudah tergabung atau dikelola admin). */
async function assertJoinRequired(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, pendingJoin: true, isSystemAdmin: true, _count: { select: { memberships: true } } },
  });
  if (!user) throw httpError(401, 'Akun tidak ditemukan. Silakan login kembali.');
  if (!user.pendingJoin || user.isSystemAdmin || user._count.memberships > 0) {
    throw httpError(409, 'Akun sudah tergabung.');
  }
  return user;
}

/**
 * Cocokkan PIN. Tanpa `code`, sasaran dikenali dari PIN (alur halaman Bergabung); dengan `code`, PIN harus milik
 * sasaran itu. PIN salah dicatat pembatas percobaan.
 */
async function checkPin(actor, code, pin) {
  assertNotLocked(actor);
  const valid = typeof pin === 'string' && PIN_PATTERN.test(pin);
  let unit = null;
  if (code) {
    unit = await findTargetUnit(code, { withHash: true });
    if (!unit.joinPin) throw httpError(403, 'PIN ini belum diaktifkan admin. Hubungi admin.');
    if (!(valid && (await bcrypt.compare(pin, unit.joinPin.pinHash)))) unit = null;
  } else {
    if (!(await prisma.unitJoinPin.count())) throw httpError(403, 'PIN belum diatur admin. Hubungi admin.');
    if (valid) unit = await findUnitByPin(pin);
  }
  if (!unit) {
    recordFailure(actor);
    throw httpError(403, 'PIN salah.');
  }
  return unit;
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
  const units = await getTargetUnits();
  return {
    join_required: joinRequired,
    direktorats: units.map((u) => ({ code: u.code, name: u.name, pin_active: Boolean(u.joinPin) })),
  };
}

/** POST /api/onboarding/verify { pin, direktorat? } -> sasaran pemilik PIN + daftar tim (kosong untuk ADMIN) */
async function verifyPin(actor, body = {}) {
  await assertJoinRequired(actor.userId);
  const unit = await checkPin(actor, optionalTarget(body.direktorat), body.pin);
  const isAdmin = unit.code === 'ADMIN';
  return {
    direktorat: unit.code,
    direktorat_name: isAdmin ? 'Administrator' : unit.name,
    kind: isAdmin ? 'ADMIN' : 'TEAM',
    teams: isAdmin ? [] : await getTeamsUnder(unit.id),
  };
}

/** POST /api/onboarding/join { pin, unitId?, name?, direktorat? } */
async function join(actor, body = {}) {
  const { userId } = actor;
  const user = await assertJoinRequired(userId);
  const name = normalizeName(body.name);
  const unit = await checkPin(actor, optionalTarget(body.direktorat), body.pin);
  const code = unit.code;

  if (code === 'ADMIN') {
    await prisma.user.update({ where: { id: userId }, data: { isSystemAdmin: true, pendingJoin: false, ...(name ? { name } : {}) } });
    failures.delete(`u:${userId}`);
    await logActivity({
      actorId: userId,
      action: 'org.admin.join',
      entityType: 'User',
      entityId: userId,
      summary: 'bergabung sebagai Administrator dengan PIN Admin',
      metadata: { via: 'google_pin', userName: name || user.name },
    });
    return { unit_id: null, unit_name: 'Administrator', direktorat: code };
  }

  const teams = await getTeamsUnder(unit.id);
  const team = teams.find((t) => t.id === String(body.unitId || ''));
  if (!team) throw httpError(400, 'Pilih tim di unit ini.');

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
    summary: `bergabung ke ${team.name} (${TARGET_LABELS[code] || code}) dengan PIN`,
    metadata: { via: 'google_pin', userName: name || user.name },
  });
  return { unit_id: team.id, unit_name: team.name, direktorat: code };
}

// ---------------------------------------------------------------------------
// Pengaturan PIN (admin)
// ---------------------------------------------------------------------------
/** GET /api/onboarding/pins */
async function listPins() {
  const units = await getTargetUnits();
  return units.map((u) => ({
    direktorat: u.code,
    unit_id: u.id,
    name: u.code === 'ADMIN' ? 'Administrator (akses penuh, termasuk Pengaturan)' : u.name,
    pin_active: Boolean(u.joinPin),
    updated_at: u.joinPin ? u.joinPin.updatedAt.toISOString() : null,
  }));
}

/** PUT /api/onboarding/pins/:code { pin } ; pin null/'' = nonaktifkan */
async function setPin(adminId, target, body = {}) {
  const code = normalizeTarget(target);
  const unit = await findTargetUnit(code);
  const label = TARGET_LABELS[code] || code;
  const raw = body.pin;
  if (raw === null || raw === undefined || raw === '') {
    await prisma.unitJoinPin.deleteMany({ where: { unitId: unit.id } });
    await logActivity({ actorId: adminId, action: 'org.join_pin.disable', entityType: 'OrgUnit', entityId: unit.id, unitId: unit.id, summary: `menonaktifkan PIN bergabung ${label}` });
    return { direktorat: code, pin_active: false };
  }
  const pin = String(raw).trim();
  if (!PIN_PATTERN.test(pin)) throw httpError(400, 'PIN harus tepat 5 digit angka.');
  // Sasaran dikenali dari PIN, jadi PIN tidak boleh sama dengan PIN sasaran lain.
  if (await findUnitByPin(pin, { exceptUnitId: unit.id })) throw httpError(400, 'PIN ini sudah dipakai unit lain. Gunakan PIN berbeda.');
  const pinHash = await bcrypt.hash(pin, 10);
  await prisma.unitJoinPin.upsert({
    where: { unitId: unit.id },
    create: { unitId: unit.id, pinHash, updatedById: adminId },
    update: { pinHash, updatedById: adminId },
  });
  await logActivity({ actorId: adminId, action: 'org.join_pin.update', entityType: 'OrgUnit', entityId: unit.id, unitId: unit.id, summary: `mengganti PIN bergabung ${label}` });
  return { direktorat: code, pin_active: true };
}

module.exports = { getOptions, verifyPin, join, listPins, setPin, resetFailures, PIN_PATTERN, TARGET_CODES };
