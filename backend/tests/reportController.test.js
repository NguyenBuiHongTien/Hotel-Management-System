jest.mock('../models/reportModel', () => ({ create: jest.fn(), find: jest.fn(), findById: jest.fn() }));
jest.mock('../models/roomModel', () => ({ find: jest.fn() }));
jest.mock('../models/invoiceModel', () => ({ aggregate: jest.fn() }));
jest.mock('../models/bookingModel', () => ({ find: jest.fn() }));

const Room = require('../models/roomModel');
const Invoice = require('../models/invoiceModel');
const Booking = require('../models/bookingModel');
const {
  getRevenueReportPreview,
  getOccupancyReportPreview,
} = require('../controllers/reportController');

function createRes() {
  return {
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  };
}

describe('reportController date range validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 400 when revenue preview receives invalid date', async () => {
    const req = { query: { fromDate: 'not-a-date', toDate: '2026-05-01' } };
    const res = createRes();
    const next = jest.fn();

    await getRevenueReportPreview(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).toHaveBeenCalled();
    expect(String(next.mock.calls[0][0].message)).toContain('not a valid date');
    expect(Invoice.aggregate).not.toHaveBeenCalled();
  });

  it('returns 400 when occupancy preview receives reversed range', async () => {
    const req = { query: { fromDate: '2026-05-10', toDate: '2026-05-01' } };
    const res = createRes();
    const next = jest.fn();

    await getOccupancyReportPreview(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).toHaveBeenCalled();
    expect(String(next.mock.calls[0][0].message)).toContain('on or before');
    expect(Room.find).not.toHaveBeenCalled();
    expect(Booking.find).not.toHaveBeenCalled();
  });

  it('clips reservations to the inclusive report range and counts each room-night once', async () => {
    Room.find.mockReturnValue({ select: () => ({ lean: async () => [
      { _id: 'room-1', status: 'occupied' }, { _id: 'room-2', status: 'available' },
    ] }) });
    Booking.find.mockReturnValue({ select: () => ({ sort: () => ({ lean: async () => [
      { room: 'room-1', checkInDate: '2026-04-28', checkOutDate: '2026-05-03' },
      { room: 'room-1', checkInDate: '2026-05-02', checkOutDate: '2026-05-04' },
      { room: 'room-2', checkInDate: '2026-04-30', checkOutDate: '2026-05-01' },
    ] }) }) });

    const req = { query: { fromDate: '2026-05-01', toDate: '2026-05-02' } };
    const res = createRes();
    const next = jest.fn();

    await getOccupancyReportPreview(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      bookingsOverlapping: 2,
      occupiedRoomNights: 2,
      availableRoomNights: 4,
      occupancyRate: 50,
    }));
  });
});
