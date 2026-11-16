// Membangun AccessContext untuk akun lama sesuai pemetaan role -> permission (ARSITEKTUR.md 4.5),
// memakai tabel pemetaan yang sama dengan migration & seed-org.js.
const { buildAccessContext } = require('../../backend/src/modules/access/access.services');
const { LEGACY_ROLE_PERMISSIONS } = require('../../backend/src/prisma/seed-org');

function legacyPermissionRows(role, operatorDirektorat) {
  const mapping = LEGACY_ROLE_PERMISSIONS[role];
  if (!mapping) return [];
  if (mapping.scoped && !operatorDirektorat) return [];
  return mapping.permissions.map((permission) => ({
    permission,
    scopeDirektorat: mapping.scoped ? operatorDirektorat : null,
  }));
}

function legacyAccess(role, operatorDirektorat = null, extra = {}) {
  return buildAccessContext({
    user: {
      id: `user-${role}-${operatorDirektorat || 'ALL'}`,
      name: role,
      email: `${role.toLowerCase()}@test`,
      role,
      operatorDirektorat,
      isSystemAdmin: false,
    },
    permissions: legacyPermissionRows(role, operatorDirektorat),
    memberships: extra.memberships || [],
    units: extra.units || [],
  });
}

function customAccess({ permissions = [], memberships = [], units = [], isSystemAdmin = false, role = null } = {}) {
  return buildAccessContext({
    user: { id: 'user-custom', name: 'Custom', email: 'custom@test', role, operatorDirektorat: null, isSystemAdmin },
    permissions,
    memberships,
    units,
  });
}

module.exports = { legacyAccess, legacyPermissionRows, customAccess };
