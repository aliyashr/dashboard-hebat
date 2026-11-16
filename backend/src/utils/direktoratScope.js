// Filter cakupan direktorat untuk service baca program/proposal.
// Nilai `scope` berasal dari programViewFilter(req):
//   undefined         tanpa filter (cakupan semua direktorat)
//   'DPPM'            satu direktorat (bentuk yang sama dengan operatorDirektorat lama -> perilaku identik)
//   ['DPPM', 'DHK']   beberapa direktorat (akun baru dengan beberapa cakupan)

/** Kondisi Prisma untuk kolom `direktorat`. */
function direktoratFilter(scope, { insensitive = false } = {}) {
  if (!scope) return undefined;
  if (Array.isArray(scope)) return { in: scope };
  return insensitive ? { equals: scope, mode: 'insensitive' } : scope;
}

/** Apakah nilai direktorat (mis. dari query string) berada di dalam cakupan. */
function inDirektoratScope(scope, value) {
  if (!scope) return true;
  const upper = String(value ?? '').trim().toUpperCase();
  if (Array.isArray(scope)) return scope.includes(upper);
  return upper === scope;
}

module.exports = { direktoratFilter, inDirektoratScope };
