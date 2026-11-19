// File: tests/org.test.js
// Milik Jalur C: Pengujian Unit & Logika Bisnis Organisasi (Org) dan Profil.
const bcrypt = require('bcryptjs');
const orgService = require('../backend/src/modules/org/org.services');
const profileService = require('../backend/src/modules/profile/profile.services');
const prisma = require('../backend/src/config/prisma');
const { logActivity } = require('../backend/src/lib/activityLog');

jest.mock('../backend/src/config/prisma', () => ({
  orgUnit: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    aggregate: jest.fn(),
  },
  unitMembership: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  workTask: {
    count: jest.fn(),
    findMany: jest.fn(),
  },
  user: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
  userPermission: {
    findMany: jest.fn(),
    deleteMany: jest.fn(),
    createMany: jest.fn(),
  },
  activityLog: {
    findMany: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
  },
  appSetting: {
    findMany: jest.fn(),
    upsert: jest.fn(),
  },
  $transaction: jest.fn(),
}));

jest.mock('../backend/src/lib/activityLog', () => ({
  logActivity: jest.fn().mockResolvedValue({ id: 'log-1' }),
}));

describe('Jalur C: Org & Profile Services', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // =========================================================================
  // 1. STRUKTUR ORGANISASI (OrgUnit)
  // =========================================================================
  describe('Struktur Organisasi (OrgUnit)', () => {
    it('listUnits: menyusun pohon hierarki, menghitung anggota dan tugas aktif', async () => {
      prisma.orgUnit.findMany.mockResolvedValueOnce([
        {
          id: 'u-root',
          parentId: null,
          type: 'DITJEN',
          name: 'Ditjen Risbang',
          code: 'ditjen',
          direktoratCode: null,
          hasWorkspace: false,
          taskCreatePolicy: 'KOORDINATOR',
          sortOrder: 0,
          isActive: true,
          _count: { memberships: 1, tasks: 1 },
        },
        {
          id: 'u-dppm',
          parentId: 'u-root',
          type: 'DIREKTORAT',
          name: 'Direktorat PPM',
          code: 'dppm',
          direktoratCode: 'DPPM',
          hasWorkspace: false,
          taskCreatePolicy: 'KOORDINATOR',
          sortOrder: 1,
          isActive: true,
          _count: { memberships: 2, tasks: 0 },
        },
      ]);

      const tree = await orgService.listUnits({ includeInactive: false });
      expect(tree).toHaveLength(1);
      expect(tree[0].id).toBe('u-root');
      expect(tree[0].member_count).toBe(1);
      expect(tree[0].active_task_count).toBe(1);
      expect(tree[0].children).toHaveLength(1);
      expect(tree[0].children[0].id).toBe('u-dppm');
      expect(tree[0].children[0].member_count).toBe(2);
      expect(tree[0].children[0].direktorat_code).toBe('DPPM');
    });

    it('createUnit: berhasil membuat unit baru dan membuat kode otomatis jika kosong', async () => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({ id: 'u-root', type: 'DITJEN', isActive: true });
      prisma.orgUnit.findUnique.mockResolvedValueOnce(null); // kode unik tim-robotika
      prisma.orgUnit.aggregate.mockResolvedValueOnce({ _max: { sortOrder: 2 } });
      prisma.orgUnit.create.mockResolvedValueOnce({
        id: 'u-new',
        parentId: 'u-root',
        type: 'TIM',
        name: 'Tim Robotika',
        code: 'tim-robotika',
        direktoratCode: null,
        hasWorkspace: true,
        taskCreatePolicy: 'SEMUA_ANGGOTA',
        sortOrder: 3,
        isActive: true,
      });

      const res = await orgService.createUnit(
        { parentId: 'u-root', type: 'TIM', name: 'Tim Robotika' },
        'actor-1'
      );

      expect(res.id).toBe('u-new');
      expect(res.code).toBe('tim-robotika');
      expect(logActivity).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'org.unit.create', entityId: 'u-new' })
      );
    });

    it('createUnit: gagal (400) jika tipe unit tidak valid', async () => {
      await expect(
        orgService.createUnit({ parentId: 'u-root', type: 'INVALID_TYPE', name: 'Tes' }, 'actor-1')
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('updateUnit: menolak pengubahan tipe pada unit ber-direktoratCode (409)', async () => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({
        id: 'u-dppm',
        type: 'DIREKTORAT',
        direktoratCode: 'DPPM',
        name: 'DPPM',
      });

      await expect(
        orgService.updateUnit('u-dppm', { type: 'TIM' }, 'actor-1')
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it('moveUnit: menolak memindahkan unit ber-direktoratCode (409)', async () => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({
        id: 'u-dppm',
        direktoratCode: 'DPPM',
        name: 'DPPM',
      });

      await expect(
        orgService.moveUnit('u-dppm', { parentId: 'u-other' }, 'actor-1')
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it('moveUnit: menolak perpindahan yang membentuk siklus ke turunannya (409)', async () => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({
        id: 'u-parent',
        direktoratCode: null,
        parentId: 'u-root',
      });
      // Target parent u-child ada
      prisma.orgUnit.findUnique.mockResolvedValueOnce({
        id: 'u-child',
        parentId: 'u-parent',
        isActive: true,
      });
      // isDescendant: cek parentId dari u-child
      prisma.orgUnit.findUnique.mockResolvedValueOnce({ parentId: 'u-parent' });

      await expect(
        orgService.moveUnit('u-parent', { parentId: 'u-child' }, 'actor-1')
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it('deactivateUnit: menolak menonaktifkan unit ber-direktoratCode (409)', async () => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({
        id: 'u-dppm',
        direktoratCode: 'DPPM',
        name: 'DPPM',
      });

      await expect(orgService.deactivateUnit('u-dppm', 'actor-1')).rejects.toMatchObject({
        statusCode: 409,
      });
    });

    it('activateUnit: berhasil mengaktifkan kembali unit nonaktif', async () => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({
        id: 'u-sub',
        isActive: false,
        name: 'Sub Tim',
        direktoratCode: null,
      });
      prisma.orgUnit.update.mockResolvedValueOnce({
        id: 'u-sub',
        isActive: true,
        name: 'Sub Tim',
      });

      const res = await orgService.activateUnit('u-sub', 'actor-1');
      expect(res.is_active).toBe(true);
      expect(logActivity).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'org.unit.activate', entityId: 'u-sub' })
      );
    });
  });

  // =========================================================================
  // 2. KEANGGOTAAN UNIT (UnitMembership)
  // =========================================================================
  describe('Keanggotaan Unit (UnitMembership)', () => {
    it('listMembers: mengembalikan daftar anggota beserta keanggotaan unit lain', async () => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({ id: 'u-1', name: 'Tim A' });
      prisma.unitMembership.findMany.mockResolvedValueOnce([
        {
          id: 'm-1',
          userId: 'user-1',
          unitId: 'u-1',
          role: 'KOORDINATOR',
          user: { id: 'user-1', name: 'Budi', email: 'budi@example.com', isActive: true },
        },
      ]);
      prisma.unitMembership.findMany.mockResolvedValueOnce([
        {
          id: 'm-2',
          userId: 'user-1',
          unitId: 'u-2',
          role: 'ANGGOTA',
          unit: { id: 'u-2', name: 'Tim B' },
        },
      ]);

      const members = await orgService.listMembers('u-1');
      expect(members).toHaveLength(1);
      expect(members[0].role).toBe('KOORDINATOR');
      expect(members[0].other_units).toHaveLength(1);
      expect(members[0].other_units[0].name).toBe('Tim B');
    });

    it.each(['TIM', 'SUBBAGIAN', 'SUBDIREKTORAT'])('addMember: peran PIMPINAN ditolak (400) di unit %s', async (type) => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({ id: 'u-tim', type, isActive: true, name: 'Unit' });
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'user-1', isActive: true });

      await expect(
        orgService.addMember('u-tim', { userId: 'user-1', role: 'PIMPINAN' }, 'actor-1')
      ).rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining('Koordinator') });
      expect(prisma.unitMembership.create).not.toHaveBeenCalled();
    });

    it.each(['DITJEN', 'DIREKTORAT', 'SEKRETARIAT', 'BAGIAN'])('addMember: peran PIMPINAN diterima di unit %s', async (type) => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({ id: 'u-x', type, isActive: true, name: 'Unit' });
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'user-1', isActive: true });
      prisma.unitMembership.findUnique.mockResolvedValueOnce(null);
      prisma.unitMembership.create.mockResolvedValueOnce({
        id: 'm-new', role: 'PIMPINAN', user: { id: 'user-1', name: 'Budi', email: 'b@x' }, unit: { id: 'u-x', name: 'Unit' },
      });

      await expect(
        orgService.addMember('u-x', { userId: 'user-1', role: 'PIMPINAN' }, 'actor-1')
      ).resolves.toMatchObject({ role: 'PIMPINAN' });
    });

    it('updateMembership: mengubah peran menjadi PIMPINAN di unit Tim ditolak (400)', async () => {
      prisma.unitMembership.findUnique.mockResolvedValueOnce({
        id: 'm-1', role: 'KOORDINATOR', unitId: 'u-tim',
        user: { id: 'user-1', name: 'Budi', email: 'b@x' }, unit: { id: 'u-tim', name: 'Tim', type: 'TIM' },
      });

      await expect(orgService.updateMembership('m-1', { role: 'PIMPINAN' }, 'actor-1')).rejects.toMatchObject({ statusCode: 400 });
      expect(prisma.unitMembership.update).not.toHaveBeenCalled();
    });

    it('updateUnit: mengubah Bagian ber-Pimpinan menjadi Tim ditolak (409)', async () => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({ id: 'u-bagian', type: 'BAGIAN', direktoratCode: null, name: 'Bagian' });
      prisma.unitMembership.count.mockResolvedValueOnce(1);

      await expect(orgService.updateUnit('u-bagian', { type: 'TIM' }, 'actor-1')).rejects.toMatchObject({ statusCode: 409 });
    });

    it('addMember: menolak (409) jika pengguna sudah terdaftar di unit tersebut', async () => {
      prisma.orgUnit.findUnique.mockResolvedValueOnce({ id: 'u-1', isActive: true });
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'user-1', isActive: true });
      prisma.unitMembership.findUnique.mockResolvedValueOnce({ id: 'm-exist' });

      await expect(
        orgService.addMember('u-1', { userId: 'user-1', role: 'ANGGOTA' }, 'actor-1')
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it('removeMembership: menolak (409) jika user masih PIC tugas aktif dan force=false', async () => {
      prisma.unitMembership.findUnique.mockResolvedValueOnce({
        id: 'm-1',
        userId: 'user-1',
        unitId: 'u-1',
        user: { name: 'Budi' },
        unit: { name: 'Tim A' },
      });
      // Ada 2 tugas aktif di mana user-1 adalah PIC
      prisma.workTask.count.mockResolvedValueOnce(2);

      await expect(
        orgService.removeMembership('m-1', { force: false }, 'actor-1')
      ).rejects.toMatchObject({
        statusCode: 409,
        data: expect.objectContaining({ active_task_count: 2 }),
      });
    });

    it('removeMembership: berhasil mengeluarkan jika force=true meski ada tugas aktif', async () => {
      prisma.unitMembership.findUnique.mockResolvedValueOnce({
        id: 'm-1',
        userId: 'user-1',
        unitId: 'u-1',
        user: { name: 'Budi' },
        unit: { name: 'Tim A' },
      });
      prisma.unitMembership.delete.mockResolvedValueOnce({ id: 'm-1' });

      const res = await orgService.removeMembership('m-1', { force: true }, 'actor-1');
      expect(res.id).toBe('m-1');
      expect(prisma.unitMembership.delete).toHaveBeenCalledWith({ where: { id: 'm-1' } });
    });
  });

  // =========================================================================
  // 3. PENGGUNA (User)
  // =========================================================================
  describe('Pengguna (User)', () => {
    it('createUser: membuat pengguna dengan email dinormalisasi dan password bcrypt', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null); // belum ada
      prisma.user.create.mockImplementationOnce(async ({ data }) => ({
        id: 'user-new',
        name: data.name,
        email: data.email,
        isActive: data.isActive,
        isSystemAdmin: data.isSystemAdmin,
        role: null,
        _count: { memberships: 0 },
        permissions: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      }));

      const res = await orgService.createUser(
        {
          name: 'Staff Baru',
          email: '  Staff.Baru@Example.com  ',
          password: 'password123',
          isSystemAdmin: false,
        },
        'actor-1'
      );

      expect(res.email).toBe('staff.baru@example.com');
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'staff.baru@example.com',
            passwordHash: expect.any(String),
          }),
        })
      );
    });

    it('createUser: gagal (400) jika password kurang dari 8 karakter', async () => {
      await expect(
        orgService.createUser({ name: 'Tes', email: 'tes@example.com', password: '123' }, 'actor-1')
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('createUser: gagal (409) jika email sudah dipakai', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'user-existing' });

      await expect(
        orgService.createUser(
          { name: 'Tes', email: 'tes@example.com', password: 'password123' },
          'actor-1'
        )
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it('updateUser: menolak (409) menonaktifkan diri sendiri', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'actor-1',
        isActive: true,
        isSystemAdmin: true,
      });

      await expect(
        orgService.updateUser('actor-1', { isActive: false }, 'actor-1')
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it('updateUser: menolak (409) mencabut status isSystemAdmin jika dia admin terakhir', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'admin-1',
        isActive: true,
        isSystemAdmin: true,
      });
      // 0 admin lain yang aktif
      prisma.user.count.mockResolvedValueOnce(0);

      await expect(
        orgService.updateUser('admin-1', { isSystemAdmin: false }, 'actor-2')
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it('resetPassword: gagal (400) jika kata sandi baru < 8 karakter', async () => {
      await expect(
        orgService.resetPassword('user-1', { password: 'short' }, 'actor-1')
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  // =========================================================================
  // 4. PERMISSION & CAKUPAN
  // =========================================================================
  describe('Permission & Cakupan', () => {
    it('replacePermissions: menolak (400) permission yang tidak dikenal', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u-1', name: 'User 1' });

      await expect(
        orgService.replacePermissions(
          'u-1',
          [{ permission: 'HACK_SYSTEM', scopeDirektorat: null }],
          'actor-1'
        )
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('replacePermissions: menolak (400) cakupan direktorat di luar DPPM/DHK/DBTPP/null', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u-1', name: 'User 1' });

      await expect(
        orgService.replacePermissions(
          'u-1',
          [{ permission: 'PROGRAM_VIEW', scopeDirektorat: 'DIKTI' }],
          'actor-1'
        )
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('replacePermissions: berhasil mengganti permission secara transaksional', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u-1', name: 'User 1' });
      prisma.$transaction.mockImplementationOnce(async (callback) => {
        const txPrisma = {
          userPermission: {
            deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
            createMany: jest.fn().mockResolvedValue({ count: 2 }),
            findMany: jest.fn().mockResolvedValue([
              { permission: 'PROGRAM_VIEW', scopeDirektorat: 'DPPM' },
              { permission: 'KNOWLEDGE_VIEW', scopeDirektorat: null },
            ]),
          },
        };
        return callback(txPrisma);
      });

      const res = await orgService.replacePermissions(
        'u-1',
        [
          { permission: 'PROGRAM_VIEW', scopeDirektorat: 'DPPM' },
          { permission: 'KNOWLEDGE_VIEW', scopeDirektorat: null },
        ],
        'actor-1'
      );

      expect(res).toHaveLength(2);
      expect(res[0].permission).toBe('PROGRAM_VIEW');
      expect(res[0].scope).toBe('DPPM');
      expect(logActivity).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'org.permissions.replace' })
      );
    });
  });

  // =========================================================================
  // 5. AUDIT LOG & PENGATURAN APLIKASI
  // =========================================================================
  describe('Audit Log & Pengaturan Aplikasi', () => {
    it('listAuditLogs: mengembalikan log terfilter dengan metadata pagination', async () => {
      prisma.activityLog.count.mockResolvedValueOnce(1);
      prisma.activityLog.findMany.mockResolvedValueOnce([
        {
          id: 'log-1',
          actor: { id: 'act-1', name: 'Administrator' },
          action: 'org.user.create',
          entityType: 'User',
          entityId: 'u-1',
          summary: 'menambahkan pengguna baru',
          metadata: { email: 'baru@example.com' },
          createdAt: new Date('2026-11-16T10:00:00Z'),
        },
      ]);

      const res = await orgService.listAuditLogs({ action: 'org.user.create', page: 1, limit: 10 });
      expect(res.data).toHaveLength(1);
      expect(res.meta.total).toBe(1);
      expect(res.data[0].action).toBe('org.user.create');
    });

    it('getSettings: mengembalikan pengaturan gabungan default dan database', async () => {
      prisma.appSetting.findMany.mockResolvedValueOnce([
        { key: 'queue.proposal_stale_days', value: 45 },
      ]);

      const settings = await orgService.getSettings();
      expect(settings['app.name']).toBe('Dashboard Program Pendanaan Ditjen Risbang');
      expect(settings['queue.proposal_stale_days']).toBe(45);
      expect(settings['queue.pencairan_stale_days']).toBe(14);
    });

    it('getPublicSettings: hanya kunci app.*, nilai database menimpa default, string kosong menyembunyikan', async () => {
      prisma.appSetting.findMany.mockResolvedValueOnce([
        { key: 'app.name', value: '  Nama Baru  ' },
        { key: 'app.address', value: '' },
      ]);

      const info = await orgService.getPublicSettings();
      expect(prisma.appSetting.findMany).toHaveBeenLastCalledWith({
        where: { key: { in: expect.arrayContaining(['app.name', 'app.address']) } },
      });
      expect(info['app.name']).toBe('Nama Baru');
      expect(info['app.address']).toBe('');
      expect(info['app.institution_unit']).toBe('Direktorat Jenderal Riset dan Pengembangan');
      expect(Object.keys(info).every((key) => key.startsWith('app.'))).toBe(true);
    });

    it('updateSettings: melakukan upsert pengaturan dan mencatat activity log', async () => {
      prisma.appSetting.upsert.mockResolvedValue({});
      prisma.appSetting.findMany.mockResolvedValueOnce([
        { key: 'app.name', value: 'Risbang Workspace Baru' },
      ]);

      const res = await orgService.updateSettings(
        { 'app.name': 'Risbang Workspace Baru' },
        'actor-1'
      );

      expect(prisma.appSetting.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { key: 'app.name' } })
      );
      expect(res['app.name']).toBe('Risbang Workspace Baru');
      expect(logActivity).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'org.settings.update' })
      );
    });
  });

  // =========================================================================
  // 6. PROFIL PENGGUNA (Profile Service)
  // =========================================================================
  describe('Profil Pengguna (Profile Service)', () => {
    it('getProfile: mengembalikan data profil, keanggotaan unit, dan izin pengguna', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'u-me',
        name: 'Siti Operator',
        email: 'siti@example.com',
        isActive: true,
        isSystemAdmin: false,
        role: null,
        memberships: [
          {
            id: 'm-1',
            unitId: 'unit-dhk',
            role: 'ANGGOTA',
            unit: { id: 'unit-dhk', name: 'Tim Produk', code: 'dhk-produk', type: 'TIM', direktoratCode: null },
          },
        ],
        permissions: [
          { permission: 'PROGRAM_VIEW', scopeDirektorat: 'DHK' },
        ],
      });

      const profile = await profileService.getProfile('u-me');
      expect(profile.name).toBe('Siti Operator');
      expect(profile.is_system_admin).toBe(false);
      expect(profile.memberships).toHaveLength(1);
      expect(profile.memberships[0].unit_name).toBe('Tim Produk');
      expect(profile.permissions).toHaveLength(1);
      expect(profile.permissions[0].permission).toBe('PROGRAM_VIEW');
      expect(profile.permissions[0].scope).toBe('DHK');
    });

    it('updateProfile: memperbarui nama dan mencatat activity log', async () => {
      prisma.user.update.mockResolvedValueOnce({
        id: 'u-me',
        name: 'Siti Rahmawati',
        email: 'siti@example.com',
        isActive: true,
        isSystemAdmin: false,
        role: null,
        memberships: [],
        permissions: [],
      });

      const res = await profileService.updateProfile('u-me', { name: '  Siti Rahmawati  ' });
      expect(res.name).toBe('Siti Rahmawati');
      expect(logActivity).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'profile.update', entityId: 'u-me' })
      );
    });

    it('updateProfile: menolak (400) nama kosong', async () => {
      await expect(profileService.updateProfile('u-me', { name: '   ' })).rejects.toMatchObject({
        statusCode: 400,
      });
    });

    it('changePassword: gagal (400) jika password lama tidak cocok', async () => {
      profileService._clearPasswordAttempts('u-me');
      const hash = await bcrypt.hash('correctPassword123', 10);
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u-me', passwordHash: hash });

      await expect(
        profileService.changePassword('u-me', {
          currentPassword: 'wrongPassword!',
          newPassword: 'newPassword1234',
        })
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('changePassword: berhasil mengubah jika password lama cocok', async () => {
      profileService._clearPasswordAttempts('u-me');
      const hash = await bcrypt.hash('correctPassword123', 10);
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'u-me', passwordHash: hash });
      prisma.user.update.mockResolvedValueOnce({ id: 'u-me' });

      const res = await profileService.changePassword('u-me', {
        currentPassword: 'correctPassword123',
        newPassword: 'newSecurePassword456',
      });

      expect(res.ok).toBe(true);
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'u-me' },
          data: expect.objectContaining({ passwordHash: expect.any(String) }),
        })
      );
      expect(logActivity).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'profile.change_password', entityId: 'u-me' })
      );
    });

    it('changePassword: gagal (429) jika salah 5 kali berturut-turut', async () => {
      profileService._clearPasswordAttempts('u-brute');
      const hash = await bcrypt.hash('correctPassword123', 10);

      for (let i = 0; i < 5; i++) {
        prisma.user.findUnique.mockResolvedValueOnce({ id: 'u-brute', passwordHash: hash });
        await expect(
          profileService.changePassword('u-brute', {
            currentPassword: 'wrongPassword',
            newPassword: 'newPassword123',
          })
        ).rejects.toMatchObject({ statusCode: 400 });
      }

      // Percobaan ke-6 harus kena rate limit 429
      await expect(
        profileService.changePassword('u-brute', {
          currentPassword: 'correctPassword123',
          newPassword: 'newPassword123',
        })
      ).rejects.toMatchObject({ statusCode: 429 });
    });
  });
});
