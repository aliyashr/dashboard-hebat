// Verifikasi ID token "Sign in with Google" (Google Identity Services) tanpa
// dependensi baru: kunci publik Google (JWKS) diambil lewat fetch bawaan Node,
// diubah dengan `crypto.createPublicKey`, lalu diverifikasi `jsonwebtoken`.
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];
const DEFAULT_CACHE_MS = 60 * 60 * 1000;

let cache = { keys: new Map(), expiresAt: 0 };

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getGoogleClientId() {
  const value = (process.env.GOOGLE_CLIENT_ID || '').trim();
  return value || null;
}

function parseMaxAge(cacheControl) {
  const match = /max-age=(\d+)/i.exec(cacheControl || '');
  return match ? Number(match[1]) * 1000 : DEFAULT_CACHE_MS;
}

async function loadGoogleKeys(fetchImpl, { force = false } = {}) {
  if (!force && cache.keys.size && Date.now() < cache.expiresAt) return cache.keys;

  let response;
  try {
    response = await fetchImpl(GOOGLE_CERTS_URL);
  } catch (err) {
    console.error('[AUTH GOOGLE] Gagal mengambil kunci publik Google:', err.message);
    throw httpError(503, 'Layanan Google sedang tidak dapat dihubungi. Coba lagi nanti.');
  }
  if (!response.ok) {
    console.error('[AUTH GOOGLE] Respons kunci publik Google:', response.status);
    throw httpError(503, 'Layanan Google sedang tidak dapat dihubungi. Coba lagi nanti.');
  }

  const body = await response.json();
  const keys = new Map();
  for (const jwk of body.keys || []) {
    if (jwk.kid && jwk.kty === 'RSA') keys.set(jwk.kid, crypto.createPublicKey({ key: jwk, format: 'jwk' }));
  }
  const cacheControl = response.headers && typeof response.headers.get === 'function'
    ? response.headers.get('cache-control')
    : null;
  cache = { keys, expiresAt: Date.now() + parseMaxAge(cacheControl) };
  return keys;
}

/**
 * Memverifikasi ID token Google dan mengembalikan email terverifikasi (huruf kecil).
 * Melempar error dengan statusCode 400/401/503 bila token tidak sah.
 */
async function verifyGoogleCredential(credential, { clientId = getGoogleClientId(), fetchImpl = globalThis.fetch } = {}) {
  if (!clientId) throw httpError(503, 'Login dengan Google belum diaktifkan di server.');
  if (typeof credential !== 'string' || !credential || credential.length > 8192) {
    throw httpError(400, 'Token Google wajib diisi.');
  }

  const decoded = jwt.decode(credential, { complete: true });
  const kid = decoded && decoded.header && decoded.header.kid;
  if (!kid || decoded.header.alg !== 'RS256') throw httpError(401, 'Token Google tidak valid.');

  let keys = await loadGoogleKeys(fetchImpl);
  // Google merotasi kunci; bila kid belum dikenal, ambil ulang sekali.
  if (!keys.has(kid)) keys = await loadGoogleKeys(fetchImpl, { force: true });
  const publicKey = keys.get(kid);
  if (!publicKey) throw httpError(401, 'Token Google tidak valid.');

  let payload;
  try {
    payload = jwt.verify(credential, publicKey, {
      algorithms: ['RS256'],
      audience: clientId,
      issuer: GOOGLE_ISSUERS,
    });
  } catch (err) {
    const expired = err && err.name === 'TokenExpiredError';
    throw httpError(401, expired ? 'Sesi Google sudah kedaluwarsa. Coba masuk lagi.' : 'Token Google tidak valid.');
  }

  const emailVerified = payload.email_verified === true || payload.email_verified === 'true';
  if (!payload.email || !emailVerified) throw httpError(401, 'Email akun Google belum terverifikasi.');

  return { email: String(payload.email).trim().toLowerCase(), name: payload.name || null };
}

function resetGoogleKeyCache() {
  cache = { keys: new Map(), expiresAt: 0 };
}

module.exports = { verifyGoogleCredential, getGoogleClientId, resetGoogleKeyCache, GOOGLE_CERTS_URL };
