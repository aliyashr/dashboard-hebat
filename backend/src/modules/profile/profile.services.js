// File: profile.services.js
// Milik Jalur C (Profil). Logika bisnis profil pengguna dan perubahan kata sandi mandiri.
// Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.5.
const bcrypt = require('bcryptjs');
const prisma = require('../../config/prisma');
const { logActivity } = require('../../lib/activityLog');

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function notFound(message) {
  const err = new Error(message);
  err.statusCode = 404;
  return err;
}

function tooManyRequests(message) {
  const err = new Error(message);
  err.statusCode = 429;
  return err;
}

// In-memory rate limiting untuk ganti kata sandi yang salah (5 percobaan dalam 15 menit)
const passwordAttempts = new Map();
const PASSWORD_WINDOW_MS = 15 * 60 * 1000;
const PASSWORD_MAX_ATTEMPTS = 5;

function checkPasswordRateLimit(userId) {
  const now = Date.now();
  const entry = passwordAttempts.get(userId);
  if (!entry) return;

  if (now - entry.firstAttemptAt >= PASSWORD_WINDOW_MS) {
    passwordAttempts.delete(userId);
    return;
  }

  if (entry.count >= PASSWORD_MAX_ATTEMPTS) {
    const remainingSec = Math.ceil((PASSWORD_WINDOW_MS - (now - entry.firstAttemptAt)) / 1000);
    throw tooManyRequests(`Terlalu banyak percobaan salah kata sandi. Coba lagi dalam ${Math.ceil(remainingSec / 60)} menit.`);
  }
}

function recordFailedPasswordAttempt(userId) {
  const now = Date.now();
  const entry = passwordAttempts.get(userId);
  if (!entry || now - entry.firstAttemptAt >= PASSWORD_WINDOW_MS) {
    passwordAttempts.set(userId, { count: 1, firstAttemptAt: now });
  } else {
    entry.count += 1;
  }
}

function clearPasswordAttempts(userId) {
  passwordAttempts.delete(userId);
}

function formatProfile(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    is_active: user.isActive,
    is_system_admin: Boolean(user.isSystemAdmin),
    legacy_role: user.role ?? null,
    memberships: (user.memberships || []).map((m) => ({
      membership_id: m.id,
      unit_id: m.unitId,
      unit_name: m.unit?.name ?? '',
      unit_code: m.unit?.code ?? '',
      unit_type: m.unit?.type ?? '',
      direktorat_code: m.unit?.direktoratCode ?? null,
      role: m.role,
    })),
    permissions: (user.permissions || []).map((p) => ({
      permission: p.permission,
      scope: p.scopeDirektorat ?? null,
    })),
  };
}

async function getProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        include: {
          unit: {
            select: { id: true, name: true, code: true, type: true, direktoratCode: true },
          },
        },
        orderBy: { unit: { name: 'asc' } },
      },
      permissions: {
        orderBy: { permission: 'asc' },
      },
    },
  });

  if (!user) throw notFound('Pengguna tidak ditemukan.');
  return formatProfile(user);
}

async function updateProfile(userId, { name }) {
  if (typeof name !== 'string' || !name.trim()) {
    throw badRequest('Nama tidak boleh kosong.');
  }

  const trimmed = name.trim();
  const user = await prisma.user.update({
    where: { id: userId },
    data: { name: trimmed },
    include: {
      memberships: {
        include: {
          unit: {
            select: { id: true, name: true, code: true, type: true, direktoratCode: true },
          },
        },
      },
      permissions: true,
    },
  });

  await logActivity({
    actorId: userId,
    action: 'profile.update',
    entityType: 'User',
    entityId: userId,
    summary: `memperbarui profil diri (${trimmed})`,
  });

  return formatProfile(user);
}

async function changePassword(userId, { currentPassword, newPassword }) {
  if (typeof currentPassword !== 'string' || !currentPassword) {
    throw badRequest('Kata sandi saat ini wajib diisi.');
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw badRequest('Kata sandi baru minimal 8 karakter.');
  }

  checkPasswordRateLimit(userId);

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound('Pengguna tidak ditemukan.');

  const match = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!match) {
    recordFailedPasswordAttempt(userId);
    throw badRequest('Kata sandi saat ini tidak cocok.');
  }

  clearPasswordAttempts(userId);

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  await logActivity({
    actorId: userId,
    action: 'profile.change_password',
    entityType: 'User',
    entityId: userId,
    summary: 'mengubah kata sandi akun sendiri',
  });

  return { ok: true };
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  // Ekspor pembantu untuk pengujian unit
  _clearPasswordAttempts: clearPasswordAttempts,
};
