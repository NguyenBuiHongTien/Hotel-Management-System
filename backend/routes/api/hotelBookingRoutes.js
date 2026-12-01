const express = require('express');
const mongoose = require('mongoose');
const { createHash, randomBytes } = require('node:crypto');
const Booking = require('../../models/bookingModel');
const Room = require('../../models/roomModel');
const Invoice = require('../../models/invoiceModel');
const Review = require('../../models/reviewModel');
const BookingRequest = require('../../models/bookingRequestModel');
const auth = require('../../middleware/hotelBookingAuth');
const { bookingContact } = require('../../utils/bookingContact');
const { reserveInSession, cancelInSession } = require('../../services/bookingService');
const { BOOKABLE_ROOM_STATUSES, buildBookingOverlapFilter } = require('../../utils/bookingOverlap');
const { fail, stay, normalizeBooking, cancellationPolicy } = require('../../utils/integrationBooking');

const router = express.Router();
router.use(auth);

const REVIEW_PAGE_SIZE = 20;
const reviewSummary = { averageRating: null, reviewCount: 0, commentCount: 0 };

const summarizeReviews = (filter, groupBy) => Review.aggregate([
  { $match: { ...filter, hidden: false } },
  { $group: {
    _id: groupBy,
    averageRating: { $avg: '$rating' },
    reviewCount: { $sum: 1 },
    commentCount: { $sum: { $cond: [{ $ne: [{ $ifNull: ['$comment', ''] }, ''] }, 1, 0] } },
  } },
]);

function reviewSummaryView(summary) {
  return summary ? {
    averageRating: Math.round(summary.averageRating * 10) / 10,
    reviewCount: summary.reviewCount,
    commentCount: summary.commentCount,
  } : reviewSummary;
}

async function roomsWithRatings(rooms) {
  const roomIds = rooms.map(room => room._id);
  if (!roomIds.length) return [];
  const summaries = await summarizeReviews({ room: { $in: roomIds } }, '$room');
  const byRoom = new Map(summaries.map(summary => [String(summary._id), summary]));
  return rooms.map(room => ({
    ...roomView(room),
    ...reviewSummaryView(byRoom.get(String(room._id))),
  }));
}

function roomView(room) {
  return {
    roomId: String(room._id), name: `Room ${room.roomNumber}`, roomNumber: room.roomNumber,
    roomType: { id: String(room.roomType._id), name: room.roomType.typeName },
    description: room.roomType.description || '', capacity: room.roomType.capacity,
    imageUrl: room.roomType.imageUrl || null,
    amenities: room.roomType.amenities || [], nightlyRate: room.roomType.basePrice, currency: 'VND',
  };
}

function bookingView(booking, room, roomType, guest, invoice = null) {
  const snapshot = booking.source === 'hotelbooking' ? bookingContact(booking) : (booking.guestSnapshot?.fullName ? booking.guestSnapshot : guest);
  return {
    bookingId: String(booking._id), reference: booking.reference,
    roomId: String(room?._id || booking.room), roomName: room ? `Room ${room.roomNumber}` : null,
    guestName: snapshot?.fullName || '', phone: snapshot?.phoneNumber || '', email: snapshot?.email || '',
    checkIn: new Date(booking.checkInDate).toISOString().slice(0, 10),
    checkOut: new Date(booking.checkOutDate).toISOString().slice(0, 10),
    guests: booking.numberOfGuests,
    nights: Math.ceil((booking.checkOutDate - booking.checkInDate) / 86400000),
    nightlyRate: booking.nightlyRate ?? roomType?.basePrice ?? null,
    totalPrice: booking.totalPrice, currency: 'VND', status: booking.status, note: booking.note || '',
    ...cancellationPolicy(booking, invoice, true),
  };
}

router.get('/rooms', async (req, res) => {
  const rooms = await Room.find({ isBookableOnline: true }).populate('roomType').sort('roomNumber');
  res.json({ rooms: await roomsWithRatings(rooms.filter(room => room.roomType)) });
});

router.get('/rooms/:roomId/reviews', async (req, res) => {
  const { roomId } = req.params;
  const rawOffset = req.query.offset ?? '0';
  const offset = Number(rawOffset);
  if (!mongoose.isObjectIdOrHexString(roomId) || typeof rawOffset !== 'string'
    || !/^\d+$/.test(rawOffset) || !Number.isSafeInteger(offset)) {
    return res.status(400).json({ message: 'Invalid room or review offset.' });
  }
  const room = new mongoose.Types.ObjectId(roomId);
  if (!await Room.exists({ _id: room, isBookableOnline: true })) {
    return res.status(404).json({ message: 'Room is not available online.' });
  }
  const filter = { room, hidden: false };
  const [[summary], reviews] = await Promise.all([
    summarizeReviews({ room }, null),
    Review.find(filter).select('rating comment createdAt -_id')
      .sort({ createdAt: -1, _id: -1 }).skip(offset).limit(REVIEW_PAGE_SIZE).lean(),
  ]);
  const totals = reviewSummaryView(summary);
  const nextOffset = offset + reviews.length;
  return res.json({
    ...totals,
    nextOffset: reviews.length && nextOffset < totals.reviewCount ? nextOffset : null,
    reviews,
  });
});


router.get('/rooms/available', async (req, res) => {
  const data = { checkIn: req.query.checkIn, checkOut: req.query.checkOut, guests: Number(req.query.guests) };
  const nights = stay(data);
  const conflicts = await Booking.find(buildBookingOverlapFilter({
    checkInDate: data.checkIn, checkOutDate: data.checkOut,
  })).select('room');
  const rooms = await Room.find({
    isBookableOnline: true, status: { $in: BOOKABLE_ROOM_STATUSES },
    _id: { $nin: conflicts.map(booking => booking.room) },
  }).populate('roomType').sort('roomNumber');
  const available = await roomsWithRatings(rooms.filter(room => room.roomType && room.roomType.capacity >= data.guests));
  res.json({ rooms: available.map(room => ({ ...room, nights, totalPrice: room.nightlyRate * nights })) });
});

function replay(request, hash, data) {
  if (request.hash !== hash) fail(409, 'Idempotency-Key was already used with different booking data');
  // Hash equality proves these are the original normalized inputs. Never expose
  // an email inherited by the old implementation's cached creation receipt.
  return { ...request.response, guestName: data.guestName, phone: data.phone, email: data.email };
}

router.post('/bookings', async (req, res) => {
  const key = req.get('Idempotency-Key');
  if (!key || !/^[A-Za-z0-9._:-]{8,128}$/.test(key)) fail(400, 'Idempotency-Key must contain 8-128 letters, digits, dots, underscores, colons or hyphens');
  const data = normalizeBooking(req.body);
  const hash = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const scope = { client: req.integrationClient, key };
  const existing = await BookingRequest.findOne(scope);
  if (existing) return res.status(200).set('Idempotency-Replayed', 'true').json(replay(existing, hash, data));

  const session = await mongoose.startSession();
  let response;
  let replayed = false;
  const reference = `HB-${randomBytes(12).toString('hex').toUpperCase()}`;
  try {
    await session.withTransaction(async () => {
      const previous = await BookingRequest.findOne(scope).session(session);
      if (previous) { response = replay(previous, hash, data); replayed = true; return; }
      stay(data);
      const result = await reserveInSession({
        roomId: data.roomId, checkInDate: data.checkIn, checkOutDate: data.checkOut,
        numberOfGuests: data.guests, note: data.note,
        guestInfo: { fullName: data.guestName, phoneNumber: data.phone, email: data.email },
      }, session, { client: req.integrationClient, reference });
      response = bookingView(result.booking, result.room, result.roomType, result.guest);
      await BookingRequest.create([{ ...scope, hash, booking: result.booking._id, response }], { session });
    });
  } catch (error) {
    // A concurrent request may have committed this key while our transaction retried.
    const committed = await BookingRequest.findOne(scope);
    if (committed) { response = replay(committed, hash, data); replayed = true; }
    else throw error;
  } finally {
    await session.endSession();
  }
  res.status(replayed ? 200 : 201).set('Idempotency-Replayed', String(replayed)).json(response);
});

router.param('bookingId', (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) return res.status(404).json({ message: 'Booking not found' });
  next();
});

function bookingScope(req) {
  return { _id: req.params.bookingId, source: 'hotelbooking', integrationClient: req.integrationClient };
}

async function currentView(id) {
  const booking = await Booking.findById(id).populate('guest').populate({ path: 'room', populate: { path: 'roomType' } });
  if (!booking) fail(404, 'Booking not found');
  const invoice = await Invoice.findOne({ booking: booking._id });
  return bookingView(booking, booking.room, booking.room?.roomType, booking.guest, invoice);
}

router.get('/bookings/:bookingId', async (req, res) => {
  const booking = await Booking.findOne(bookingScope(req));
  if (!booking) fail(404, 'Booking not found');
  res.json(await currentView(booking._id));
});

router.post('/bookings/:bookingId/cancel', async (req, res) => {
  const session = await mongoose.startSession();
  let id;
  try {
    await session.withTransaction(async () => {
      const booking = await Booking.findOne(bookingScope(req)).session(session);
      if (!booking) fail(404, 'Booking not found');
      await cancelInSession(booking, session, { customer: true });
      id = booking._id;
    });
  } finally {
    await session.endSession();
  }
  res.json(await currentView(id));
});

module.exports = router;
