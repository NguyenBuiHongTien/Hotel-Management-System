jest.mock('../models/roomModel', () => ({
  findOneAndUpdate: jest.fn(),
  exists: jest.fn(),
}));

const Room = require('../models/roomModel');
const { updateRoomStatus } = require('../controllers/roomController');

async function run(role, status) {
  const req = { params: { roomId: 'room-1' }, body: { status }, user: { role } };
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  await updateRoomStatus(req, res, next);
  return { res, next };
}

describe('room status workflow', () => {
  it.each(['receptionist', 'maintenance', 'manager', 'accountant'])(
    'blocks direct changes from %s',
    async (role) => {
      const { res } = await run(role, 'cleaning');
      expect(res.status).toHaveBeenCalledWith(403);
      expect(Room.findOneAndUpdate).not.toHaveBeenCalled();
    }
  );

  it.each(['occupied', 'maintenance'])('blocks direct transitions to %s', async (status) => {
    const { res } = await run('housekeeper', status);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(Room.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it.each([
    ['available', 'dirty'],
    ['dirty', 'cleaning'],
    ['cleaning', 'available'],
  ])('updates %s to %s only with a matching current status', async (from, to) => {
    const room = { _id: 'room-1', status: to };
    Room.findOneAndUpdate.mockReturnValue({ populate: jest.fn().mockResolvedValue(room) });
    const { res, next } = await run('housekeeper', to);
    expect(Room.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'room-1', status: from }, { $set: { status: to } }, { new: true }
    );
    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(room);
  });

  it('rejects a skipped or stale transition for an existing room', async () => {
    Room.findOneAndUpdate.mockReturnValue({ populate: jest.fn().mockResolvedValue(null) });
    Room.exists.mockResolvedValue({ _id: 'room-1' });
    const { res } = await run('housekeeper', 'available');
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).not.toHaveBeenCalled();
  });
});

