// File: tests/org.smoke.js
// Milik Jalur C: Pengujian smoke endpoint /api/org dan /api/me terhadap database nyata.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'local-api-smoke-test-secret-that-is-at-least-32-characters';
}

const app = require('../server');

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function call(base, path, options = {}) {
  const res = await fetch(`${base}${path}`, options);
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data };
}

async function main() {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/api`;

  try {
    console.log('[org.smoke] 1. Login Administrator (isSystemAdmin)...');
    const pm = await call(base, '/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@gmail.com', password: 'admin12345678' }),
    });
    assert(pm.status === 200, `Login Administrator gagal (${pm.status})`);
    const pmToken = pm.data.token;

    console.log('[org.smoke] 2. Login pengguna non-admin (Setditjen)...');
    const updater = await call(base, '/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'pimpinan-setditjen@gmail.com', password: 'pimpinansetditjen123' }),
    });
    assert(updater.status === 200, `Login Updater gagal (${updater.status})`);
    const updaterToken = updater.data.token;

    console.log('[org.smoke] 3. Verifikasi guard requireSystemAdmin pada /org/units...');
    const forbidden = await call(base, '/org/units', {
      headers: { Authorization: `Bearer ${updaterToken}` },
    });
    assert(forbidden.status === 403, `Non-admin harus 403, didapat ${forbidden.status}`);

    const anon = await call(base, '/org/units');
    assert(anon.status === 401, `Anonim harus 401, didapat ${anon.status}`);

    console.log('[org.smoke] 4. Admin mengakses GET /org/units...');
    const units = await call(base, '/org/units', {
      headers: { Authorization: `Bearer ${pmToken}` },
    });
    assert(units.status === 200 && Array.isArray(units.data.data), 'GET /org/units harus mengembalikan pohon unit');
    console.log(`[org.smoke]    Ditemukan ${units.data.data.length} unit akar.`);

    console.log('[org.smoke] 5. Admin mengakses GET /org/users...');
    const users = await call(base, '/org/users?limit=5', {
      headers: { Authorization: `Bearer ${pmToken}` },
    });
    assert(users.status === 200 && Array.isArray(users.data.data), 'GET /org/users harus mengembalikan daftar pengguna');
    assert(users.data.meta && users.data.meta.total > 0, 'meta pagination harus ada');

    console.log('[org.smoke] 6. Endpoint izin per pengguna sudah dihapus (404)...');
    const perms = await call(base, '/org/permissions?limit=5', {
      headers: { Authorization: `Bearer ${pmToken}` },
    });
    assert(perms.status === 404, 'GET /org/permissions harus sudah dihapus');

    console.log('[org.smoke] 7. Admin mengakses GET /org/audit-logs...');
    const logs = await call(base, '/org/audit-logs?limit=5', {
      headers: { Authorization: `Bearer ${pmToken}` },
    });
    assert(logs.status === 200 && Array.isArray(logs.data.data), 'GET /org/audit-logs harus mengembalikan activity logs');

    console.log('[org.smoke] 8. Admin mengakses GET /org/settings...');
    const settings = await call(base, '/org/settings', {
      headers: { Authorization: `Bearer ${pmToken}` },
    });
    assert(settings.status === 200 && settings.data.data['app.name'], 'GET /org/settings harus mengembalikan data setting');

    console.log('[org.smoke] 9. Pengguna mengakses GET /me/profile...');
    const profile = await call(base, '/me/profile', {
      headers: { Authorization: `Bearer ${updaterToken}` },
    });
    assert(profile.status === 200 && profile.data.data.email === 'pimpinan-setditjen@gmail.com', 'GET /me/profile harus mengembalikan profil');
    assert(Array.isArray(profile.data.data.memberships), 'memberships harus array');
    assert(Array.isArray(profile.data.data.permissions), 'permissions harus array');

    console.log('[org.smoke] Semua pengujian smoke Jalur C (Backend) BERHASIL.');
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error('[org.smoke] Gagal:', err);
  process.exit(1);
});
