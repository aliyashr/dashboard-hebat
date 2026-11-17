// Uji unit model akses (ARSITEKTUR.md bagian 4).
jest.mock('../backend/src/config/prisma', () => ({}));

const {
  ALL,
  buildAccessContext,
  mergeScopes,
  normalizeScope,
  scopeIncludes,
  scopeToFilter,
  toAccessResponse,
  toAiRole,
} = require('../backend/src/modules/access/access.services');
const { legacyAccess, customAccess } = require('./helpers/legacyAccess');

const UNITS = [
  { id: 'ditjen', parentId: null, type: 'DITJEN', name: 'Ditjen', code: 'ditjen', direktoratCode: null, hasWorkspace: false },
  { id: 'dppm', parentId: 'ditjen', type: 'DIREKTORAT', name: 'DPPM', code: 'dppm', direktoratCode: 'DPPM', hasWorkspace: false },
  { id: 'dppm-riset', parentId: 'dppm', type: 'TIM', name: 'Tim Riset', code: 'dppm-riset', direktoratCode: null, hasWorkspace: true },
  { id: 'dppm-konsorsium', parentId: 'dppm', type: 'TIM', name: 'Tim Konsorsium', code: 'dppm-konsorsium', direktoratCode: null, hasWorkspace: true },
  { id: 'dhk', parentId: 'ditjen', type: 'DIREKTORAT', name: 'DHK', code: 'dhk', direktoratCode: 'DHK', hasWorkspace: false },
  { id: 'dhk-produk', parentId: 'dhk', type: 'TIM', name: 'Tim Produk', code: 'dhk-produk', direktoratCode: null, hasWorkspace: true },
  { id: 'set', parentId: 'ditjen', type: 'SEKRETARIAT', name: 'Setditjen', code: 'set', direktoratCode: null, hasWorkspace: false },
  { id: 'set-keu', parentId: 'set', type: 'TIM', name: 'Tim Keuangan', code: 'set-keu', direktoratCode: null, hasWorkspace: true },
];

describe('utilitas cakupan', () => {
  it('menormalkan daftar direktorat, tiga direktorat = ALL', () => {
    expect(normalizeScope(['DHK', 'DPPM', 'DHK', 'X'])).toEqual(['DPPM', 'DHK']);
    expect(normalizeScope(['DPPM', 'DHK', 'DBTPP'])).toBe(ALL);
    expect(mergeScopes(['DPPM'], ALL)).toBe(ALL);
    expect(mergeScopes(['DPPM'], ['DBTPP'])).toEqual(['DPPM', 'DBTPP']);
  });

  it('scopeToFilter: ALL -> undefined, satu -> string (bentuk lama), banyak -> array', () => {
    expect(scopeToFilter(ALL)).toBeUndefined();
    expect(scopeToFilter(['DHK'])).toBe('DHK');
    expect(scopeToFilter(['DPPM', 'DHK'])).toEqual(['DPPM', 'DHK']);
    expect(scopeIncludes(['DPPM'], 'dppm')).toBe(true);
    expect(scopeIncludes(['DPPM'], 'DHK')).toBe(false);
  });
});

describe('pemetaan role lama', () => {
  it('UPDATER: semua permission program cakupan ALL + knowledge', () => {
    const a = legacyAccess('UPDATER');
    for (const p of ['PROGRAM_VIEW', 'PROGRAM_MANAGE', 'PROGRAM_STAGE_UPDATE', 'PROPOSAL_UPLOAD', 'PROPOSAL_STAGE_UPDATE', 'PENCAIRAN_UPDATE']) {
      expect(a.perm[p]).toBe(ALL);
    }
    expect(a.perm.KNOWLEDGE_VIEW).toBe(true);
    expect(a.programViewScope).toBe(ALL);
    expect(a.programQueueDirektorats).toEqual(['DPPM', 'DHK', 'DBTPP']);
    expect(a.menu).toMatchObject({ program: true, knowledge: true, pengaturan: false, monitoring: false });
  });

  it('OPERATOR DHK: kelola program + update tahapan di DHK, tanpa proposal/pencairan/knowledge', () => {
    const a = legacyAccess('OPERATOR', 'DHK');
    expect(a.perm.PROGRAM_MANAGE).toEqual(['DHK']);
    expect(a.perm.PROGRAM_STAGE_UPDATE).toEqual(['DHK']);
    expect(a.perm.PROPOSAL_UPLOAD).toEqual([]);
    expect(a.perm.PENCAIRAN_UPDATE).toEqual([]);
    expect(a.perm.KNOWLEDGE_VIEW).toBe(false);
    expect(a.programViewScope).toEqual(['DHK']);
    expect(a.programQueueDirektorats).toEqual(['DHK']);
    expect(toAiRole(a)).toEqual({ user_role: 'OPERATOR', operator_direktorat: 'DHK' });
  });

  it('SUPERVISOR: lihat semua + knowledge, tanpa permission ubah', () => {
    const a = legacyAccess('SUPERVISOR');
    expect(a.programViewScope).toBe(ALL);
    expect(a.perm.PROGRAM_MANAGE).toEqual([]);
    expect(a.perm.KNOWLEDGE_VIEW).toBe(true);
    expect(a.programQueueDirektorats).toEqual([]);
    expect(toAiRole(a)).toEqual({ user_role: 'SUPERVISOR', operator_direktorat: null });
  });
});

describe('keanggotaan unit', () => {
  it('PIMPINAN Ditjen melihat semua unit, lihat semua program, monitoring level DITJEN', () => {
    const a = customAccess({ memberships: [{ unitId: 'ditjen', role: 'PIMPINAN' }], units: UNITS });
    expect(a.visibleUnitIds.size).toBe(UNITS.length);
    expect(a.editableUnitIds.size).toBe(0);
    expect(a.programViewScope).toBe(ALL);
    expect(a.monitoring).toEqual({ level: 'DITJEN', rootUnitIds: ['ditjen'] });
    expect(a.programQueueDirektorats).toEqual([]);
  });

  it('PIMPINAN DPPM: turunan DPPM saja, program DPPM, monitoring DIREKTORAT', () => {
    const a = customAccess({ memberships: [{ unitId: 'dppm', role: 'PIMPINAN' }], units: UNITS });
    expect([...a.visibleUnitIds].sort()).toEqual(['dppm', 'dppm-konsorsium', 'dppm-riset']);
    expect(a.programViewScope).toEqual(['DPPM']);
    expect(a.monitoring.level).toBe('DIREKTORAT');
    expect(toAiRole(a)).toEqual({ user_role: 'OPERATOR', operator_direktorat: 'DPPM' });
  });

  it('PIMPINAN Sekretariat tidak mendapat cakupan program', () => {
    const a = customAccess({ memberships: [{ unitId: 'set', role: 'PIMPINAN' }], units: UNITS });
    expect(a.programViewScope).toEqual([]);
    expect(a.menu.program).toBe(false);
    expect(toAiRole(a)).toEqual({ user_role: 'OPERATOR', operator_direktorat: '__TANPA_DIREKTORAT__' });
  });

  it('KOORDINATOR + ANGGOTA: melihat semua tim satu direktorat, edit hanya di unit koordinator, monitoring TIM', () => {
    const a = customAccess({
      memberships: [
        { unitId: 'dppm-riset', role: 'KOORDINATOR' },
        { unitId: 'dppm-konsorsium', role: 'ANGGOTA' },
      ],
      units: UNITS,
    });
    // Baca: seluruh pohon DPPM (direktorat + semua timnya), bukan direktorat lain.
    expect([...a.visibleUnitIds].sort()).toEqual(['dppm', 'dppm-konsorsium', 'dppm-riset']);
    expect([...a.editableUnitIds]).toEqual(['dppm-riset']);
    expect([...a.memberUnitIds].sort()).toEqual(['dppm-konsorsium', 'dppm-riset']);
    expect(a.monitoring).toEqual({ level: 'TIM', rootUnitIds: ['dppm-riset'] });
    expect(a.programViewScope).toEqual([]);
    expect(a.memberships.find((m) => m.unitId === 'dppm-riset').path.map((p) => p.name)).toEqual(['Ditjen', 'DPPM']);
  });

  it('kontributor rencana kerja: KOORDINATOR/ANGGOTA di bawah direktorat, tanpa memperluas cakupan lihat program', () => {
    const member = customAccess({ memberships: [{ unitId: 'dppm-riset', role: 'ANGGOTA' }], units: UNITS });
    expect(member.programContributeScope).toEqual(['DPPM']);
    expect(member.programViewScope).toEqual([]);
    expect(member.menu.program).toBe(false);
    const pimpinan = customAccess({ memberships: [{ unitId: 'dppm', role: 'PIMPINAN' }], units: UNITS });
    expect(pimpinan.programContributeScope).toEqual([]);
    expect(customAccess({ memberships: [], units: UNITS }).programContributeScope).toEqual([]);
  });

  it('anggota satu tim melihat tim lain di direktorat yang sama (baca saja), tidak di direktorat lain', () => {
    const a = customAccess({ memberships: [{ unitId: 'dhk-produk', role: 'ANGGOTA' }], units: UNITS });
    expect(a.visibleUnitIds.has('dhk-produk')).toBe(true);
    expect(a.visibleUnitIds.has('dhk')).toBe(true);
    expect(a.visibleUnitIds.has('dppm-riset')).toBe(false);
    expect([...a.memberUnitIds]).toEqual(['dhk-produk']);
    expect([...a.editableUnitIds]).toEqual([]);
    const set = customAccess({ memberships: [{ unitId: 'set-keu', role: 'KOORDINATOR' }], units: UNITS });
    expect([...set.visibleUnitIds].sort()).toEqual(['set', 'set-keu']);
    expect([...set.editableUnitIds]).toEqual(['set-keu']);
  });

  it('unit nonaktif (tidak ada di daftar units) diabaikan', () => {
    const a = customAccess({ memberships: [{ unitId: 'hilang', role: 'KOORDINATOR' }], units: UNITS });
    expect(a.memberships).toEqual([]);
    expect(a.monitoring.level).toBeNull();
  });
});

describe('permission akun baru', () => {
  it('gabungan beberapa direktorat dan KNOWLEDGE_VIEW (bukan admin)', () => {
    const a = customAccess({
      permissions: [
        { permission: 'PENCAIRAN_UPDATE', scopeDirektorat: 'DPPM' },
        { permission: 'PENCAIRAN_UPDATE', scopeDirektorat: 'DHK' },
        { permission: 'KNOWLEDGE_VIEW', scopeDirektorat: null },
      ],
    });
    expect(a.perm.PENCAIRAN_UPDATE).toEqual(['DPPM', 'DHK']);
    expect(a.programViewScope).toEqual(['DPPM', 'DHK']);
    expect(a.programQueueDirektorats).toEqual(['DPPM', 'DHK']);
    expect(a.menu).toMatchObject({ pengaturan: false, knowledge: true, program: true });
    expect(toAiRole(a).operator_direktorat).toBe('__TANPA_DIREKTORAT__');
  });

  it('toAccessResponse memakai snake_case sesuai kontrak 5.2', () => {
    const body = toAccessResponse(legacyAccess('OPERATOR', 'DPPM'));
    expect(Object.keys(body).sort()).toEqual(
      ['can_view_knowledge', 'memberships', 'menu', 'monitoring', 'permissions', 'program_queue_direktorats', 'program_scope', 'user'].sort(),
    );
    expect(body.program_scope).toEqual({
      view: ['DPPM'],
      manage: ['DPPM'],
      stage_update: ['DPPM'],
      proposal_upload: [],
      proposal_stage_update: [],
      pencairan_update: [],
    });
    expect(body.user.legacy_role).toBe('OPERATOR');
    expect(body.monitoring).toEqual({ level: null, root_unit_ids: [] });
  });
});

describe('model akses baru: admin sistem dan pimpinan', () => {
  const UNITS_PLUS = [
    ...UNITS,
    { id: 'set-bagian', parentId: 'set', type: 'BAGIAN', name: 'Bagian Program', code: 'set-bagian', direktoratCode: null, hasWorkspace: true },
    { id: 'set-bagian-tim', parentId: 'set-bagian', type: 'TIM', name: 'Tim Pelaporan', code: 'set-bagian-tim', direktoratCode: null, hasWorkspace: true },
    { id: 'dhk-bagian', parentId: 'dhk', type: 'BAGIAN', name: 'Bagian Umum DHK', code: 'dhk-bagian', direktoratCode: null, hasWorkspace: true },
  ];

  it('admin sistem tanpa baris izin: akses penuh dihitung di konteks', () => {
    const a = customAccess({ isSystemAdmin: true, units: UNITS_PLUS });
    for (const p of ['PROGRAM_VIEW', 'PROGRAM_MANAGE', 'PROGRAM_STAGE_UPDATE', 'PROPOSAL_UPLOAD', 'PROPOSAL_STAGE_UPDATE', 'PENCAIRAN_UPDATE']) {
      expect(a.perm[p]).toBe(ALL);
    }
    expect(a.perm.KNOWLEDGE_VIEW).toBe(true);
    expect(a.programViewScope).toBe(ALL);
    expect(a.programQueueDirektorats).toEqual(['DPPM', 'DHK', 'DBTPP']);
    for (const set of [a.visibleUnitIds, a.memberUnitIds, a.editableUnitIds]) expect(set.size).toBe(UNITS_PLUS.length);
    expect(a.monitoring).toEqual({ level: 'DITJEN', rootUnitIds: ['ditjen'] });
    expect(a.menu).toEqual({ beranda: true, ruang_kerja: true, program: true, monitoring: true, knowledge: true, pengaturan: true });
    // Baris izin asli tidak diubah (yang tampil di Pengaturan tetap apa adanya).
    expect(a.permissionRows).toEqual([]);
  });

  it('Pimpinan Ditjen juga mendapat Research Knowledge, tetap hanya melihat', () => {
    const a = customAccess({ memberships: [{ unitId: 'ditjen', role: 'PIMPINAN' }], units: UNITS_PLUS });
    expect(a.perm.KNOWLEDGE_VIEW).toBe(true);
    expect(a.menu.knowledge).toBe(true);
    expect(a.editableUnitIds.size).toBe(0);
    expect(a.memberUnitIds.size).toBe(0);
    expect(a.perm.PROGRAM_MANAGE).toEqual([]);
  });

  it('Pimpinan DPPM tidak mendapat Knowledge dan tidak melihat unit DHK', () => {
    const a = customAccess({ memberships: [{ unitId: 'dppm', role: 'PIMPINAN' }], units: UNITS_PLUS });
    expect(a.perm.KNOWLEDGE_VIEW).toBe(false);
    expect(a.visibleUnitIds.has('dhk-produk')).toBe(false);
    expect(a.visibleUnitIds.has('dhk-bagian')).toBe(false);
  });

  it('Pimpinan Bagian di bawah Sekretariat: turunan berapa pun dalamnya, tanpa program', () => {
    const a = customAccess({ memberships: [{ unitId: 'set-bagian', role: 'PIMPINAN' }], units: UNITS_PLUS });
    expect([...a.visibleUnitIds].sort()).toEqual(['set-bagian', 'set-bagian-tim']);
    expect(a.programViewScope).toEqual([]);
    expect(a.monitoring).toEqual({ level: 'DIREKTORAT', rootUnitIds: ['set-bagian'] });
  });

  it('Pimpinan Bagian di bawah DHK melihat program DHK saja', () => {
    const a = customAccess({ memberships: [{ unitId: 'dhk-bagian', role: 'PIMPINAN' }], units: UNITS_PLUS });
    expect(a.programViewScope).toEqual(['DHK']);
  });

  it('Pimpinan Sekretariat melihat semua tim di bawahnya', () => {
    const a = customAccess({ memberships: [{ unitId: 'set', role: 'PIMPINAN' }], units: UNITS_PLUS });
    expect([...a.visibleUnitIds].sort()).toEqual(['set', 'set-bagian', 'set-bagian-tim', 'set-keu']);
    expect(a.menu.program).toBe(false);
  });

  it('peran PIMPINAN di unit Tim tidak sah: fail-closed (hanya unit itu, tanpa turunan/program/monitoring)', () => {
    const a = customAccess({ memberships: [{ unitId: 'dppm-riset', role: 'PIMPINAN' }], units: UNITS_PLUS });
    expect([...a.visibleUnitIds]).toEqual(['dppm-riset']);
    expect(a.programViewScope).toEqual([]);
    expect(a.memberUnitIds.size).toBe(0);
    expect(a.editableUnitIds.size).toBe(0);
    expect(a.monitoring.level).toBeNull();
  });

  it('beberapa peran digabung: Pimpinan DPPM + Koordinator tim Setditjen + izin pencairan DHK', () => {
    const a = customAccess({
      memberships: [{ unitId: 'dppm', role: 'PIMPINAN' }, { unitId: 'set-keu', role: 'KOORDINATOR' }],
      permissions: [{ permission: 'PENCAIRAN_UPDATE', scopeDirektorat: 'DHK' }],
      units: UNITS_PLUS,
    });
    expect(a.programViewScope).toEqual(['DPPM', 'DHK']);
    expect([...a.editableUnitIds]).toEqual(['set-keu']);
    expect(a.visibleUnitIds.has('dppm-riset') && a.visibleUnitIds.has('set-keu')).toBe(true);
    expect(a.programQueueDirektorats).toEqual(['DHK']);
  });
});

describe('buildAccessContext defensif', () => {
  it('tanpa permission dan keanggotaan: hanya Beranda dan Ruang Kerja', () => {
    const a = buildAccessContext({ user: { id: 'x', name: 'X', email: 'x@test' } });
    expect(a.menu).toEqual({ beranda: true, ruang_kerja: true, program: false, monitoring: false, knowledge: false, pengaturan: false });
  });
});
