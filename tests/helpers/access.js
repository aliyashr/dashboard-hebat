// Membangun AccessContext model baru (redesign-milestone.md bagian 4) untuk uji unit.
// Struktur unit tiruan: Ditjen -> DPPM / DHK / DBTPP / Setditjen, masing-masing dengan beberapa tim.
const { buildAccessContext } = require('../../backend/src/modules/access/access.services');

const unit = (id, parentId, type, direktoratCode = null) => ({
  id, parentId, type, name: id, code: id, direktoratCode, hasWorkspace: type === 'TIM',
});

const UNITS = [
  unit('ditjen', null, 'DITJEN'),
  unit('dppm', 'ditjen', 'DIREKTORAT', 'DPPM'),
  unit('dppm-riset', 'dppm', 'TIM'),
  unit('dppm-konsorsium', 'dppm', 'TIM'),
  unit('dhk', 'ditjen', 'DIREKTORAT', 'DHK'),
  unit('dhk-produk', 'dhk', 'TIM'),
  unit('dbtpp', 'ditjen', 'DIREKTORAT', 'DBTPP'),
  unit('dbtpp-kompetensi', 'dbtpp', 'TIM'),
  unit('set', 'ditjen', 'SEKRETARIAT'),
  unit('set-keu', 'set', 'TIM'),
  unit('set-program', 'set', 'TIM'),
];

/** Tim pertama setiap unit utama. */
const TEAM_OF = { DPPM: 'dppm-riset', DHK: 'dhk-produk', DBTPP: 'dbtpp-kompetensi', SET: 'set-keu' };

function accessFor({ id = 'user-test', isSystemAdmin = false, memberships = [], role = null, operatorDirektorat = null, units = UNITS } = {}) {
  return buildAccessContext({
    user: { id, name: id, email: `${id}@test`, role, operatorDirektorat, isSystemAdmin },
    memberships,
    units,
  });
}

/** Pengguna unit utama `code` (DPPM/DHK/DBTPP/SET) dengan peran di tim pertama unit itu. */
function userOf(code, teamRole = 'ANGGOTA', extra = {}) {
  return accessFor({ id: `user-${code.toLowerCase()}`, memberships: [{ unitId: TEAM_OF[code], role: teamRole }], ...extra });
}

const adminAccess = () => accessFor({ id: 'admin', isSystemAdmin: true });

module.exports = { UNITS, TEAM_OF, accessFor, userOf, adminAccess };
