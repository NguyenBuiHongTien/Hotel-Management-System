jest.mock('../models/roomModel', () => ({ find: jest.fn() }));
jest.mock('../models/bookingModel', () => ({ find: jest.fn() }));

const Room = require('../models/roomModel');
const Booking = require('../models/bookingModel');
const { getOutlook, getPerformance } = require('../services/managerAnalyticsService');

const NOW = new Date('2026-05-04T05:00:00Z');
const ROOM_TYPE = { _id: 'standard', typeName: 'Standard' };
const DAY = 86400000;
const date = offset => new Date(Date.parse('2026-05-04') + offset * DAY).toISOString().slice(0, 10);

function stay(room, start, end, status, createdAt, nightlyRate = 100) {
  return { room, checkInDate: date(start), checkOutDate: date(end), status, createdAt, nightlyRate };
}

function mockData(stays) {
  Room.find.mockReturnValue({ select: () => ({ populate: () => ({ lean: async () => [
    { _id: 'a', roomType: ROOM_TYPE }, { _id: 'b', roomType: ROOM_TYPE },
  ] }) }) });
  Booking.find.mockImplementation(query => ({
    select: () => ({ sort: () => ({ lean: async () => stays.filter(booking =>
      query.status.$in.includes(booking.status)
      && new Date(booking.checkInDate) < query.checkInDate.$lt
      && new Date(booking.checkOutDate) >= query.checkOutDate.$gte,
    ) }) }),
  }));
}

test('suppresses the forecast during sparse history and preserves scheduled arrivals and departures', async () => {
  mockData([
    stay('a', 0, 2, 'confirmed', '2026-05-01'),
    stay('b', 0, 2, 'cancelled', '2026-05-01'),
  ]);
  const { days } = await getOutlook(NOW);
  expect(days).toHaveLength(14);
  expect(days[0]).toMatchObject({
    bookedOccupancy: 50, bookedRevenue: 100, forecastOccupancy: null, forecastRevenue: null, arrivals: 1,
  });
  expect(days[2]).toMatchObject({ bookedRooms: 0, departures: 1 });
});

test('uses same-weekday pickup at the equivalent lead time and caps it at available rooms', async () => {
  const historicalStays = [-28, -21, -14, -7].map(offset =>
    stay('b', offset, offset + 1, 'checked_out', `${date(offset - 1)}T06:00:00Z`, 200));
  mockData([
    ...historicalStays,
    stay('a', 0, 8, 'confirmed', '2026-05-01'),
    stay('b', 7, 8, 'confirmed', '2026-05-01', 300),
  ]);
  const { days } = await getOutlook(NOW);
  expect(days[0]).toMatchObject({ bookedRooms: 1, forecastOccupancy: 50, forecastRevenue: 100 });
  expect(days[7]).toMatchObject({ bookedRooms: 2, forecastOccupancy: 100, forecastRevenue: 400 });

  mockData([...historicalStays, stay('a', 0, 8, 'confirmed', '2026-05-01')]);
  const available = await getOutlook(NOW);
  expect(available.days[7]).toMatchObject({ bookedRooms: 1, forecastOccupancy: 100, forecastRevenue: 300 });
});

test('compares equal completed-day periods and uses recorded stays with weighted room-night metrics', async () => {
  const fallbackRate = { ...stay('a', -3, 0, 'checked_out'), nightlyRate: undefined, totalPrice: 900 };
  mockData([
    fallbackRate,
    stay('a', -2, -1, 'checked_out', undefined, 200),
    stay('b', -2, -1, 'confirmed', undefined, 1000),
    stay('b', -2, -1, 'no_show', undefined, 1200),
    stay('b', -35, -34, 'no_show', undefined, 1100),
    stay('b', -32, -30, 'checked_out', undefined, 150),
  ]);
  const data = await getPerformance(30, NOW);
  expect(data.days).toHaveLength(30);
  expect(data.noShows).toEqual({ current: 1, previous: 1 });
  expect(data.days[0]).toMatchObject({ date: date(-30), previousDate: date(-60) });
  expect(data.current).toMatchObject({ sold: 3, capacity: 60, revenue: 900, occupancy: 5, adr: 300, revpar: 15 });
  expect(data.previous).toMatchObject({ sold: 2, capacity: 60, revenue: 300, adr: 150, revpar: 5 });
  expect(data.roomTypes[0]).toMatchObject({ name: 'Standard', sold: 3, revenue: 900 });
});
