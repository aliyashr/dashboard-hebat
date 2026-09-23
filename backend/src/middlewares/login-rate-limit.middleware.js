const attempts = new Map();

const WINDOW_MS = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000);
const MAX_ATTEMPTS = Number(process.env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS || 5);

function getKey(req) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  return `${req.ip}:${email}`;
}

function clearExpiredAttempts(now) {
  for (const [key, attempt] of attempts) {
    if (now - attempt.firstAttemptAt >= WINDOW_MS) attempts.delete(key);
  }
}

function loginRateLimit(req, res, next) {
  const now = Date.now();
  clearExpiredAttempts(now);

  const key = getKey(req);
  const attempt = attempts.get(key);

  if (attempt && attempt.count >= MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.ceil((WINDOW_MS - (now - attempt.firstAttemptAt)) / 1000);
    res.set('Retry-After', String(Math.max(1, retryAfterSeconds)));
    return res.status(429).json({ message: 'Terlalu banyak percobaan login. Coba lagi nanti.' });
  }

  req.loginRateLimitKey = key;
  next();
}

function recordFailedLogin(key) {
  if (!key) return;

  const now = Date.now();
  const attempt = attempts.get(key);
  if (!attempt || now - attempt.firstAttemptAt >= WINDOW_MS) {
    attempts.set(key, { count: 1, firstAttemptAt: now });
    return;
  }

  attempt.count += 1;
}

function clearLoginAttempts(key) {
  if (key) attempts.delete(key);
}

module.exports = { loginRateLimit, recordFailedLogin, clearLoginAttempts };
