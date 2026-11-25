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
function issueSession(user) {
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

class GoogleAccountNotRegisteredError extends Error {
  constructor() {
    super('Akun Google ini belum terdaftar atau tidak aktif. Hubungi admin untuk didaftarkan.');
    this.statusCode = 403;
  }
}

/**
 * Login lewat Google: hanya akun yang sudah dibuat admin (email sama) yang boleh masuk,
 * karena hak akses ditentukan keanggotaan tim. Tidak ada pendaftaran otomatis.
 */
async function loginWithGoogle({ credential }, options = {}) {
  const { email } = await verifyGoogleCredential(credential, options);
  const user = await findUserByEmail(email);
  if (!user || !user.isActive) throw new GoogleAccountNotRegisteredError();
  return issueSession(user);
}

module.exports = { login, loginWithGoogle, InvalidCredentialsError, GoogleAccountNotRegisteredError };
