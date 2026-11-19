// Uji unit model akses (redesign-milestone.md bagian 4, 19 November 2026).
jest.mock('../backend/src/config/prisma', () => ({}));

const {
  ALL,
  mergeScopes,
  normalizeScope,
  scopeIncludes,
  scopeToFilter,
  toAccessResponse,
  toAiRole,
} = require('../backend/src/modules/access/access.services');
const { accessFor, userOf, adminAccess } = require('./helpers/access');

const WRITE = ['PROGRAM_MANAGE', 'PROGRAM_STAGE_UPDATE', 'PROPOSAL_UPLOAD', 'PROPOSAL_STAGE_UPDATE', 'PENCAIRAN_UPDATE'];

describe('utilitas cakupan', () => {
  it('menormalkan daftar direktorat, tiga direktorat = ALL', () => {
    expect(normalizeScope(['DHK', 'DPPM', 'DHK', 'X'])).toEqual(['DPPM', 'DHK']);
    expect(normalizeScope(['DPPM', 'DHK', 'DBTPP'])).toBe(ALL);
    expect(mergeScopes(['DPPM'], ALL)).toBe(ALL);
    expect(mergeScopes(['DPPM'], ['DBTPP'])).toEqual(['DPPM', 'DBTPP']);
  });

  it('scopeToFilter: ALL -> undefined, satu -> string, banyak -> array', () => {
    expect(scopeToFilter(ALL)).toBeUndefined();
    expect(scopeToFilter(['DHK'])).toBe('DHK');
    expect(scopeToFilter(['DPPM', 'DHK'])).toEqual(['DPPM', 'DHK']);
    expect(scopeIncludes(['DPPM'], 'dppm')).toBe(true);
    expect(scopeIncludes(['DPPM'], 'DHK')).toBe(false);
  });
});

describe('admin', () => {
  const a = adminAccess();

  it('akses penuh: semua unit terlihat dan bisa diubah, semua program bisa diubah', () => {
    expect(a.isSystemAdmin).toBe(true);
    expect(a.programWriteScope).toBe(ALL);
    for (const p of WRITE) expect(a.perm[p]).toBe(ALL);
    expect(a.visibleUnitIds.has('dhk-produk')).toBe(true);
    expect(a.editableUnitIds.has('set-keu')).toBe(true);
  });

  it('menu Monitoring dan Pengaturan hanya untuk admin', () => {
    expect(a.menu).toEqual({ beranda: true, ruang_kerja: true, program: true, knowledge: true, monitoring: true, pengaturan: true });
  });
});

describe('pengguna direktorat (DPPM)', () => {
  const a = userOf('DPPM', 'KOORDINATOR');

  it('unit utama = DPPM; melihat semua program, mengubah hanya program DPPM', () => {
    expect(a.mainUnit).toMatchObject({ id: 'dppm', direktoratCode: 'DPPM' });
    expect(a.programViewScope).toBe(ALL);
    expect(a.programWriteScope).toEqual(['DPPM']);
    for (const p of WRITE) expect(a.perm[p]).toEqual(['DPPM']);
    expect(a.perm.KNOWLEDGE_VIEW).toBe(true);
  });

  it('ruang kerja: hanya tim di DPPM; DHK dan Setditjen tidak terlihat', () => {
    expect(a.visibleUnitIds.has('dppm-riset')).toBe(true);
    expect(a.visibleUnitIds.has('dppm-konsorsium')).toBe(true);
    expect(a.visibleUnitIds.has('dhk-produk')).toBe(false);
    expect(a.visibleUnitIds.has('set-keu')).toBe(false);
  });

  it('koordinator mengelola timnya; tim lain di DPPM hanya dilihat', () => {
    expect(a.editableUnitIds.has('dppm-riset')).toBe(true);
    expect(a.memberUnitIds.has('dppm-konsorsium')).toBe(false);
    expect(a.editableUnitIds.has('dppm-konsorsium')).toBe(false);
  });

  it('anggota tidak mengelola tim tetapi tetap berhak mengubah program direktoratnya', () => {
    const anggota = userOf('DPPM', 'ANGGOTA');
    expect(anggota.memberUnitIds.has('dppm-riset')).toBe(true);
    expect(anggota.editableUnitIds.has('dppm-riset')).toBe(false);
    expect(anggota.programWriteScope).toEqual(['DPPM']);
  });

  it('tanpa Monitoring dan Pengaturan', () => {
    expect(a.menu).toMatchObject({ program: true, knowledge: true, monitoring: false, pengaturan: false });
  });
});

describe('pengguna Setditjen', () => {
  const a = userOf('SET', 'ANGGOTA');

  it('mengubah semua program', () => {
    expect(a.mainUnit).toMatchObject({ id: 'set', type: 'SEKRETARIAT' });
    expect(a.programWriteScope).toBe(ALL);
  });

  it('melihat ruang kerja tim ketiga direktorat tetapi tidak mengubahnya', () => {
    expect(a.visibleUnitIds.has('dppm-riset')).toBe(true);
    expect(a.visibleUnitIds.has('dhk-produk')).toBe(true);
    expect(a.visibleUnitIds.has('dbtpp-kompetensi')).toBe(true);
    expect(a.memberUnitIds.has('dppm-riset')).toBe(false);
    expect(a.editableUnitIds.has('dppm-riset')).toBe(false);
    expect(a.memberUnitIds.has('set-keu')).toBe(true);
  });
});

describe('data tidak sah diperlakukan fail-closed', () => {
  it('peran PIMPINAN diabaikan', () => {
    const a = accessFor({ memberships: [{ unitId: 'dppm', role: 'PIMPINAN' }] });
    expect(a.memberships).toEqual([]);
    expect(a.mainUnit).toBeNull();
    expect(a.programWriteScope).toEqual([]);
    expect(a.visibleUnitIds.size).toBe(0);
  });

  it('keanggotaan di dua unit utama: tanpa hak ubah dan tanpa ruang kerja', () => {
    const a = accessFor({ memberships: [{ unitId: 'dppm-riset', role: 'ANGGOTA' }, { unitId: 'dhk-produk', role: 'ANGGOTA' }] });
    expect(a.mainUnit).toBeNull();
    expect(a.programWriteScope).toEqual([]);
    expect(a.visibleUnitIds.size).toBe(0);
  });

  it('pengguna tanpa tim tetap melihat program dan Research Knowledge', () => {
    const a = accessFor();
    expect(a.programViewScope).toBe(ALL);
    expect(a.programWriteScope).toEqual([]);
    expect(a.menu).toMatchObject({ program: true, knowledge: true, monitoring: false });
  });
});

describe('respons /api/me/access dan ASRI', () => {
  it('mengirim unit utama dan cakupan tulis; kunci lama bernilai sama dengan write', () => {
    const res = toAccessResponse(userOf('DHK'));
    expect(res.main_unit).toMatchObject({ id: 'dhk', direktorat_code: 'DHK' });
    expect(res.program_scope).toMatchObject({ view: ALL, write: ['DHK'], manage: ['DHK'], pencairan_update: ['DHK'] });
    expect(res.permissions).toBeUndefined();
    expect(res.memberships[0]).toMatchObject({ unit_id: 'dhk-produk', main_unit_id: 'dhk' });
  });

  it('ASRI tidak berubah: akun lama memakai role lamanya, akun baru dibatasi cakupan ubah', () => {
    expect(toAiRole(userOf('DPPM', 'ANGGOTA', { role: 'OPERATOR', operatorDirektorat: 'DPPM' }))).toEqual({ user_role: 'OPERATOR', operator_direktorat: 'DPPM' });
    expect(toAiRole(userOf('DHK'))).toEqual({ user_role: 'OPERATOR', operator_direktorat: 'DHK' });
    expect(toAiRole(userOf('SET'))).toEqual({ user_role: 'SUPERVISOR', operator_direktorat: null });
    expect(toAiRole(accessFor())).toEqual({ user_role: 'OPERATOR', operator_direktorat: '__TANPA_DIREKTORAT__' });
  });
});
