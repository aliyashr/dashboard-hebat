const DEFAULT_ISSUER = 'lpdp-dashboard-api';
const DEFAULT_AUDIENCE = 'lpdp-dashboard-client';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.trim().length < 32) {
    throw new Error('JWT_SECRET wajib diisi dan minimal 32 karakter.');
  }

  return secret;
}

function getJwtSignOptions() {
  return {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    issuer: process.env.JWT_ISSUER || DEFAULT_ISSUER,
    audience: process.env.JWT_AUDIENCE || DEFAULT_AUDIENCE,
  };
}

function getJwtVerifyOptions() {
  return {
    issuer: process.env.JWT_ISSUER || DEFAULT_ISSUER,
    audience: process.env.JWT_AUDIENCE || DEFAULT_AUDIENCE,
  };
}

function assertAuthConfiguration() {
  getJwtSecret();
}

module.exports = {
  getJwtSecret,
  getJwtSignOptions,
  getJwtVerifyOptions,
  assertAuthConfiguration,
};
