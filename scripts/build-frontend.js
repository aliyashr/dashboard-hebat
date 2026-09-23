/**
 * Membangun UI React (folder `frontend`) menjadi `frontend/dist` yang disajikan server.js.
 *
 *   node scripts/build-frontend.js          -> build hanya jika sumber berubah sejak build terakhir
 *   node scripts/build-frontend.js --force  -> selalu build ulang
 *
 * Dipanggil otomatis oleh `npm start` (prestart) dan `npm run build`.
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const FRONTEND = path.join(__dirname, '..', 'frontend');
const DIST_INDEX = path.join(FRONTEND, 'dist', 'index.html');
const WATCHED = ['src', 'public', 'index.html', 'vite.config.ts', 'tailwind.config.js', 'postcss.config.js', 'package.json', 'tsconfig.json'];
const force = process.argv.includes('--force');

function run(cmd) {
  console.log(`> ${cmd}  (di folder frontend)`);
  execSync(cmd, { cwd: FRONTEND, stdio: 'inherit', shell: true });
}

function newestMtime(target) {
  if (!fs.existsSync(target)) return 0;
  const stat = fs.statSync(target);
  if (!stat.isDirectory()) return stat.mtimeMs;
  return fs.readdirSync(target).reduce((max, name) => Math.max(max, newestMtime(path.join(target, name))), stat.mtimeMs);
}

function needsBuild() {
  if (force || !fs.existsSync(DIST_INDEX)) return true;
  const builtAt = fs.statSync(DIST_INDEX).mtimeMs;
  return WATCHED.some((entry) => newestMtime(path.join(FRONTEND, entry)) > builtAt);
}

if (!fs.existsSync(path.join(FRONTEND, 'node_modules'))) {
  console.log('Dependensi frontend belum terpasang, menjalankan npm install...');
  run('npm install');
}

if (needsBuild()) {
  console.log('Membangun UI React...');
  run('npm run build');
} else {
  console.log('UI React sudah up to date (frontend/dist), build dilewati.');
}
