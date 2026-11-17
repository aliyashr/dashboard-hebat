jest.mock('../backend/src/modules/workspace/workspace.services', () => ({ archiveLinkGroup: jest.fn().mockResolvedValue({ id: 'g1' }) }));

const service = require('../backend/src/modules/workspace/workspace.services');
const controller = require('../backend/src/modules/workspace/workspace.controller');

describe('controller Kerja Tim', () => {
  it('arsip grup tautan meneruskan konteks akses ke service (bukan undefined)', async () => {
    const access = { userId: 'u1', visibleUnitIds: new Set(['unit-1']) };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await controller.archiveLinkGroup({ params: { id: 'g1' }, access }, res, jest.fn());
    expect(service.archiveLinkGroup).toHaveBeenCalledWith('g1', access);
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
