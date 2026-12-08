const Booking = require('../models/bookingModel');
const Room = require('../models/roomModel');
const { todayVN } = require('../utils/integrationBooking');
const {
  LOOKBACK_DAYS, HISTORY_DAYS, OUTLOOK_DAYS, MIN_WEEKDAY_SAMPLES, createBookingForecast,
} = require('./bookingForecast');

const DAY = 86400000;
const actualStatuses = ['checked_in', 'checked_out'];
const reservedStatuses = ['confirmed', 'checked_in'];

const dateKey = day => new Date(day).toISOString().slice(0, 10);
const dateOnly = date => Date.parse(dateKey(date));
const percent = (count, capacity) => capacity ? Math.round(1000 * count / capacity) / 10 : null;

function findStays(from, end, statuses) {
  return Booking.find({
    status: { $in: statuses },
    checkInDate: { $lt: new Date(end) },
    checkOutDate: { $gte: new Date(from) },
  }).select('room checkInDate checkOutDate status totalPrice nightlyRate createdAt').sort('_id').lean();
}

async function getInventory() {
  return Room.find().select('roomType').populate('roomType', 'typeName').lean();
}

function allocateDays(rooms, stays, from, end, includeSchedule = false) {
  const inventory = new Map(rooms.map(room => [String(room._id), room]));
  const days = Array.from({ length: (end - from) / DAY }, (_, index) => ({
    day: from + index * DAY,
    rooms: new Map(),
    arrivals: 0,
    departures: 0,
  }));

  for (const stay of stays) {
    const roomId = String(stay.room);
    if (!inventory.has(roomId)) continue;
    const start = dateOnly(stay.checkInDate);
    const checkout = dateOnly(stay.checkOutDate);
    if (checkout <= start) continue;
    const rate = stay.nightlyRate ?? stay.totalPrice / ((checkout - start) / DAY);
    const createdAt = stay.createdAt == null ? null : new Date(stay.createdAt).getTime();
    if (includeSchedule && stay.status === 'confirmed' && start >= from && start < end) {
      days[(start - from) / DAY].arrivals++;
    }
    if (includeSchedule && checkout >= from && checkout < end) {
      days[(checkout - from) / DAY].departures++;
    }
    for (let day = Math.max(start, from); day < Math.min(checkout, end); day += DAY) {
      const reservations = days[(day - from) / DAY].rooms;
      if (!reservations.has(roomId)) reservations.set(roomId, { rate, createdAt });
    }
  }
  return days;
}

function metrics(sold, capacity, revenue) {
  return {
    sold,
    capacity,
    revenue: Math.round(revenue),
    occupancy: percent(sold, capacity),
    adr: sold ? Math.round(revenue / sold) : null,
    revpar: capacity ? Math.round(revenue / capacity) : null,
  };
}

function sumRates(reservations) {
  return [...reservations.values()].reduce((sum, stay) => sum + stay.rate, 0);
}

async function getOutlook(now = new Date()) {
  const today = Date.parse(todayVN(now));
  const historyStart = today - LOOKBACK_DAYS * DAY;
  const lastDay = today + OUTLOOK_DAYS * DAY;
  const [rooms, stays] = await Promise.all([
    getInventory(),
    findStays(historyStart, lastDay, [...new Set([...actualStatuses, ...reservedStatuses])]),
  ]);
  const capacity = rooms.length;
  const historical = allocateDays(rooms, stays.filter(stay => actualStatuses.includes(stay.status)),
    historyStart, today);
  // Exclude historical rows without a usable creation time when reconstructing past booking pace.
  for (const { day, rooms: reservations } of historical) {
    for (const [roomId, stay] of reservations) {
      if (!Number.isFinite(stay.createdAt) || stay.createdAt >= day + DAY) reservations.delete(roomId);
    }
  }
  const firstObserved = historical.findIndex(day =>
    day.rooms.size > 0);
  const history = firstObserved < 0 ? [] : historical.slice(firstObserved);
  const model = createBookingForecast(history, today, now.getTime(), capacity);
  const upcoming = allocateDays(rooms, stays.filter(stay => reservedStatuses.includes(stay.status)),
    today, lastDay, true);
  const days = upcoming.map(day => {
    const available = capacity - day.rooms.size;
    const bookedRevenue = sumRates(day.rooms);
    const pickup = capacity ? model.forecast(day) : null;
    return {
      date: dateKey(day.day),
      bookedRooms: day.rooms.size,
      unreservedRooms: available,
      bookedOccupancy: percent(day.rooms.size, capacity),
      bookedRevenue: Math.round(bookedRevenue),
      forecastOccupancy: pickup ? percent(day.rooms.size + pickup.nights, capacity) : null,
      forecastRevenue: pickup ? Math.round(bookedRevenue + pickup.revenue) : null,
      arrivals: day.arrivals,
      departures: day.departures,
    };
  });
  return {
    capacity,
    historyDays: Math.min(history.length, HISTORY_DAYS),
    minimumSamples: MIN_WEEKDAY_SAMPLES,
    models: model.models,
    days,
  };
}

function summarize(days, capacity) {
  return metrics(
    days.reduce((sum, day) => sum + day.rooms.size, 0),
    days.length * capacity,
    days.reduce((sum, day) => sum + sumRates(day.rooms), 0),
  );
}

async function getPerformance(period, now = new Date()) {
  const end = Date.parse(todayVN(now));
  const start = end - period * DAY;
  const previousStart = start - period * DAY;
  const [rooms, stays] = await Promise.all([getInventory(), findStays(previousStart, end, [...actualStatuses, 'no_show'])]);
  const noShows = { current: 0, previous: 0 };
  for (const stay of stays) {
    if (stay.status !== 'no_show') continue;
    const arrival = Date.parse(todayVN(new Date(stay.checkInDate)));
    if (arrival >= previousStart && arrival < end) noShows[arrival >= start ? 'current' : 'previous']++;
  }
  const days = allocateDays(rooms, stays.filter(stay => actualStatuses.includes(stay.status)), previousStart, end);
  const current = days.slice(period);
  const previous = days.slice(0, period);
  const typeByRoom = new Map();
  const types = new Map();
  for (const room of rooms) {
    const type = room.roomType;
    const id = String(type?._id ?? 'unknown');
    if (!types.has(id)) types.set(id, { id, name: type?.typeName ?? 'Unknown room type', rooms: 0, sold: 0, revenue: 0 });
    types.get(id).rooms++;
    typeByRoom.set(String(room._id), types.get(id));
  }
  for (const day of current) {
    for (const [id, stay] of day.rooms) {
      const type = typeByRoom.get(id);
      type.sold++;
      type.revenue += stay.rate;
    }
  }
  return {
    noShows,
    current: summarize(current, rooms.length),
    previous: summarize(previous, rooms.length),
    days: current.map((day, index) => ({
      date: dateKey(day.day),
      previousDate: dateKey(previous[index].day),
      current: summarize([day], rooms.length),
      previous: summarize([previous[index]], rooms.length),
    })),
    roomTypes: [...types.values()].map(({ id, name, sold, rooms, revenue }) => ({
      id, name, ...metrics(sold, rooms * period, revenue),
    })),
  };
}

// Merge overlapping intervals per room so an old duplicate never counts the same night twice.
async function getOccupancyRoomNights(from, end, rooms) {
  const bookings = await findStays(from, end, [...new Set([...actualStatuses, ...reservedStatuses])]);
  const roomIds = new Set(rooms.map(room => String(room._id)));
  const intervalsByRoom = new Map();
  let bookingsOverlapping = 0;
  for (const booking of bookings) {
    const start = Math.max(from, dateOnly(booking.checkInDate));
    const finish = Math.min(end, dateOnly(booking.checkOutDate));
    if (start >= finish) continue;
    bookingsOverlapping++;
    const id = String(booking.room);
    if (!roomIds.has(id)) continue;
    if (!intervalsByRoom.has(id)) intervalsByRoom.set(id, []);
    intervalsByRoom.get(id).push([start, finish]);
  }
  let occupiedRoomNights = 0;
  for (const intervals of intervalsByRoom.values()) {
    intervals.sort((left, right) => left[0] - right[0]);
    let coveredUntil = from;
    for (const [start, finish] of intervals) {
      occupiedRoomNights += Math.max(0, finish - Math.max(start, coveredUntil)) / DAY;
      coveredUntil = Math.max(coveredUntil, finish);
    }
  }
  const availableRoomNights = rooms.length * (end - from) / DAY;
  return {
    bookingsOverlapping,
    distinctRoomsWithOverlap: intervalsByRoom.size,
    occupiedRoomNights,
    availableRoomNights,
    occupancyRate: percent(occupiedRoomNights, availableRoomNights),
  };
}

module.exports = { DAY, dateOnly, getOutlook, getPerformance, getOccupancyRoomNights };
