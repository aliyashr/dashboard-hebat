const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/prisma');
const { getJwtSecret, getJwtSignOptions } = require('../../config/auth');

const { DIREKTORATS: OPERATOR_DIREKTORAT } = require('../../config/direktorat');
const { verifyGoogleCredential } = require('./google.verify');

class InvalidCredentialsError extends Error {
  constructor() {
    super('Email atau password salah.');
    this.statusCode = 401;
  }
}

function validateCredentials(email, password) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    const error = new Error('Email dan password wajib diisi.');
    error.statusCode = 400;
    throw error;
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length > 254 || !/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
    const error = new Error('Format email tidak valid.');
    error.statusCode = 400;
    throw error;
  }

  if (!password || password.length > 1024) {
    const error = new Error('Password wajib diisi dan tidak boleh lebih dari 1024 karakter.');
    error.statusCode = 400;
    throw error;
  }

  return normalizedEmail;
}

async function findUserByEmail(normalizedEmail) {
  try {
    return await prisma.user.findUnique({ where: { email: normalizedEmail } });
  } catch (dbErr) {
    console.error('[AUTH] Database tidak dapat diakses:', dbErr.message);
    const error = new Error('Layanan sedang tidak tersedia. Coba lagi nanti.');
    error.statusCode = 503;
    throw error;
  }
}

/** Menerbitkan JWT aplikasi yang sama untuk login password maupun Google. */
function issueSession(user, { joinRequired = false } = {}) {
  if (user.role === 'OPERATOR' && !OPERATOR_DIREKTORAT.includes(user.operatorDirektorat)) {
    const error = new Error('Akun operator belum memiliki direktorat yang valid.');
    error.statusCode = 403;
    throw error;
  }

  const token = jwt.sign(
    { userId: user.id, role: user.role, operatorDirektorat: user.operatorDirektorat || null },
    getJwtSecret(),
    getJwtSignOptions()
  );

  return {
    token,
    user: {
      email: user.email,
      role: user.role,
      name: user.name,
      operatorDirektorat: user.operatorDirektorat || null,
      ...(joinRequired ? { joinRequired: true } : {}),
    },
  };
}

async function login({ email, password }) {
  const normalizedEmail = validateCredentials(email, password);
  const user = await findUserByEmail(normalizedEmail);

  if (!user || !user.isActive) {
    throw new InvalidCredentialsError();
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new InvalidCredentialsError();
  }

  return issueSession(user);
}

class GoogleAccountInactiveError extends Error {
  constructor() {
    super('Akun ini dinonaktifkan admin. Hubungi admin untuk mengaktifkan kembali.');
    this.statusCode = 403;
  }
}

/** Akun Google baru: password acak yang tidak diketahui siapa pun (masuk hanya lewat Google). */
async function createPendingGoogleUser(email, name) {
  const passwordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
  try {
    return await prisma.user.create({
      data: { email, name: (name || email.split('@')[0]).slice(0, 120), passwordHash, role: null, pendingJoin: true },
    });
  } catch (err) {
    // Dua login bersamaan untuk email yang sama: pakai akun yang sudah terbentuk.
    if (err && err.code === 'P2002') return findUserByEmail(email);
    throw err;
  }
}

/**
 * Login lewat Google. Email yang belum terdaftar dibuatkan akun baru dengan status menunggu PIN
 * (pendingJoin): akun itu hanya bisa membuka halaman Gabung sampai memasukkan PIN direktorat dan memilih tim.
 */
async function loginWithGoogle({ credential }, options = {}) {
  const { email, name } = await verifyGoogleCredential(credential, options);
  let user = await findUserByEmail(email);
  if (user && !user.isActive) throw new GoogleAccountInactiveError();
  if (!user) user = await createPendingGoogleUser(email, name);

  let joinRequired = false;
  if (user.pendingJoin && !user.isSystemAdmin) {
    joinRequired = (await prisma.unitMembership.count({ where: { userId: user.id } })) === 0;
  }
  return issueSession(user, { joinRequired });
}

module.exports = { login, loginWithGoogle, InvalidCredentialsError, GoogleAccountInactiveError };
