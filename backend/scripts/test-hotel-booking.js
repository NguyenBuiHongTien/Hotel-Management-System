// Real HTTP + MongoDB transaction tests, in a unique disposable database only.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');

async function main() {
  if (!process.env.MONGODB_TEST_URL) throw new Error('Set MONGODB_TEST_URL to a disposable-test MongoDB replica set connection');
  const url = new URL(process.env.MONGODB_TEST_URL);
  const database = `hotel_integration_test_${randomUUID().replaceAll('-', '')}`;
  url.pathname = `/${database}`;
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'integration-test-jwt-secret-at-least-16';
  process.env.FRONTEND_URL = 'http://localhost:3000';
  process.env.HOTEL_BOOKING_API_KEY = randomUUID();
  const Booking = require('../models/bookingModel');
  const Room = require('../models/roomModel');
  const RoomType = require('../models/roomTypeModel');
  const Guest = require('../models/guestModel');
  const Invoice = require('../models/invoiceModel');
  const User = require('../models/userModel');
  const BookingRequest = require('../models/bookingRequestModel');
  const createApp = require('../app');
  const { reserveInSession } = require('../services/bookingService');
  let server;
  try {
    await mongoose.connect(url.toString(), { serverSelectionTimeoutMS: 10000 });
    await Promise.all([Booking, Room, RoomType, Guest, Invoice, User, BookingRequest].map(model => model.init()));
    const type = await RoomType.create({ typeName: 'Test Suite', basePrice: 650000, capacity: 2, amenities: ['wifi'] });
    const room = await Room.create({ roomNumber: 'TEST-101', floor: '1', roomType: type._id, isBookableOnline: true });
    const hidden = await Room.create({ roomNumber: 'TEST-102', floor: '1', roomType: type._id });
    server = createApp().listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/integrations/hotel-booking`;
    async function call(path, body, key, token = process.env.HOTEL_BOOKING_API_KEY) {
      const response = await fetch(base + path, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(key ? { 'Idempotency-Key': key } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000),
      });
      return { status: response.status, body: await response.json() };
    }
    const date = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    const payload = { roomId: String(room._id), checkIn: date(10), checkOut: date(12), guests: 2, guestName: 'Integration Guest', phone: '+84 901 234 567', note: 'Arrival at 15:00' };
    const available = () => call(`/rooms/available?checkIn=${payload.checkIn}&checkOut=${payload.checkOut}&guests=2`);
    assert.equal((await call('/rooms', null, null, 'invalid')).status, 401);
    const catalog = await call('/rooms');
    assert.equal(catalog.body.rooms.length, 1);
    assert.equal(catalog.body.rooms[0].status, undefined);
    assert.equal((await available()).body.rooms.length, 1);
    assert.equal((await call('/bookings', { ...payload, roomId: String(hidden._id) }, 'hidden-room')).status, 404);
    assert.equal((await call('/bookings', { ...payload, guests: 3 }, 'capacity-error')).status, 400);
    await Room.updateOne({ _id: room._id }, { status: 'maintenance' });
    assert.equal((await available()).body.rooms.length, 0);
    assert.equal((await call('/bookings', payload, 'maintenance-test')).status, 409);
    await Room.updateOne({ _id: room._id }, { status: 'available' });

    const pair = await Promise.all([call('/bookings', payload, 'same-request-001'), call('/bookings', payload, 'same-request-001')]);
    assert.deepEqual(pair.map(result => result.status).sort(), [200, 201]);
    assert.deepEqual(pair[0].body, pair[1].body);
    const receipt = pair[0].body;
    assert.equal(receipt.totalPrice, 1300000);
    assert.equal(receipt.canCancel, true);
    assert.equal(await Booking.countDocuments(), 1);
    assert.equal(await BookingRequest.countDocuments(), 1);
    assert.equal((await call('/bookings', { ...payload, note: 'Different' }, 'same-request-001')).status, 409);
    assert.equal((await call('/bookings', payload, 'different-request')).status, 409);
    assert.equal((await available()).body.rooms.length, 0);
    const adjacent = await call(`/rooms/available?checkIn=${payload.checkOut}&checkOut=${date(13)}&guests=2`);
    assert.equal(adjacent.body.rooms.length, 1);
    assert.equal((await call(`/bookings/${receipt.bookingId}`)).body.note, payload.note);
    await Invoice.create({ booking: receipt.bookingId, totalAmount: receipt.totalPrice, paymentStatus: 'paid' });
    assert.equal((await call(`/bookings/${receipt.bookingId}`)).body.cancelReasonCode, 'INVOICE_PAID');
    assert.equal((await call(`/bookings/${receipt.bookingId}/cancel`, {})).status, 409);
    await Invoice.updateOne({ booking: receipt.bookingId }, { paymentStatus: 'pending' });
    for (let i = 0; i < 2; i++) {
      const cancelled = await call(`/bookings/${receipt.bookingId}/cancel`, {});
      assert.equal(cancelled.status, 200);
      assert.equal(cancelled.body.status, 'cancelled');
    }
    assert.equal((await Invoice.findOne({ booking: receipt.bookingId })).paymentStatus, 'cancelled');
    assert.equal((await available()).body.rooms.length, 1);
    assert.deepEqual((await call('/bookings', payload, 'same-request-001')).body, receipt);
    assert.equal((await call(`/bookings/${receipt.bookingId}`)).body.status, 'cancelled');

    const competing = await Promise.all([call('/bookings', payload, 'competing-key-001'), call('/bookings', payload, 'competing-key-002')]);
    assert.deepEqual(competing.map(result => result.status).sort(), [201, 409]);
    const winner = competing.find(result => result.status === 201).body;
    await Booking.updateOne({ _id: winner.bookingId }, { status: 'checked_in' });
    assert.equal((await call(`/bookings/${winner.bookingId}/cancel`, {})).status, 409);
    assert.equal((await call(`/bookings/${winner.bookingId}`)).body.status, 'checked_in');
    await Booking.updateOne({ _id: winner.bookingId }, { status: 'confirmed', checkInDate: new Date('2020-01-01') });
    assert.equal((await call(`/bookings/${winner.bookingId}`)).body.cancelReasonCode, 'CANCELLATION_DEADLINE_PASSED');
    assert.equal((await call(`/bookings/${winner.bookingId}/cancel`, {})).status, 409);
    await Booking.updateOne({ _id: winner.bookingId }, { status: 'cancelled' });

    // Race a staff reservation against an online reservation using the shared core.
    const staffId = new mongoose.Types.ObjectId();
    const session = await mongoose.startSession();
    let staff;
    try {
      const staffPromise = session.withTransaction(async () => {
        staff = await reserveInSession({ roomId: room._id, checkInDate: payload.checkIn, checkOutDate: payload.checkOut, numberOfGuests: 2, guestInfo: { fullName: 'Staff Guest', phoneNumber: '0909999999' } }, session, { userId: staffId });
      });
      const results = await Promise.allSettled([staffPromise, call('/bookings', payload, 'staff-race-online')]);
      const active = await Booking.find({ status: 'confirmed' });
      assert.equal(active.length, 1);
      assert.equal(results[1].status, 'fulfilled');
      assert.equal(results[1].value.status, results[0].status === 'fulfilled' ? 409 : 201);
    } finally { await session.endSession(); }
    if (!staff) {
      const staffBooking = await Booking.create({ guest: new mongoose.Types.ObjectId(), room: room._id, createdBy: staffId, checkInDate: date(20), checkOutDate: date(21), totalPrice: 650000 });
      assert.equal((await call(`/bookings/${staffBooking._id}`)).status, 404);
    } else assert.equal((await call(`/bookings/${staff.booking._id}`)).status, 404);

    // Shared phone is NOT identity; online contact must not read/update old Guest.
    const oldGuest = await Guest.create({ fullName: 'Old A', phoneNumber: '0908888888', email: 'old-a@example.com' });
    const contactPayload = { ...payload, checkIn: date(40), checkOut: date(42), phone: '0908888888', guestName: 'New B', email: '' };
    const blank = await call('/bookings', contactPayload, 'contact-blank-001');
    assert.equal(blank.status, 201);
    assert.equal(blank.body.email, '');
    const blankBooking = await Booking.findById(blank.body.bookingId);
    assert.equal(blankBooking.guestSnapshot.email, '');
    assert.equal(blankBooking.contactSnapshotVersion, 1);
    assert.notEqual(String(blankBooking.guest), String(oldGuest._id));
    assert.equal((await Guest.findById(oldGuest._id)).email, 'old-a@example.com');
    assert.equal((await call(`/bookings/${blank.body.bookingId}`)).body.email, '');
    const countBeforeReplay = await Guest.countDocuments();
    assert.equal((await call('/bookings', contactPayload, 'contact-blank-001')).body.email, '');
    assert.equal(await Guest.countDocuments(), countBeforeReplay);

    // Simulate pre-fix snapshot AND cached receipt. No destructive migration.
    await Booking.updateOne({ _id: blank.body.bookingId }, { $unset: { contactSnapshotVersion: '' }, $set: { 'guestSnapshot.email': 'old-a@example.com', guest: oldGuest._id } });
    await BookingRequest.updateOne({ booking: blank.body.bookingId }, { $set: { 'response.email': 'old-a@example.com' } });
    assert.equal((await call(`/bookings/${blank.body.bookingId}`)).body.email, '');
    assert.equal((await call('/bookings', contactPayload, 'contact-blank-001')).body.email, '');
    assert.equal((await Booking.findById(blank.body.bookingId)).guestSnapshot.email, 'old-a@example.com');

    const differentEmail = await call('/bookings', { ...contactPayload, checkIn: date(43), checkOut: date(44), email: 'new-b@example.com' }, 'contact-new-email');
    assert.equal(differentEmail.status, 201);
    assert.equal(differentEmail.body.email, 'new-b@example.com');
    assert.equal((await Guest.findById(oldGuest._id)).email, 'old-a@example.com');
    const emptyProfile = await Guest.create({ fullName: 'Empty Old', phoneNumber: '0907777777' });
    const fill = await call('/bookings', { ...contactPayload, checkIn: date(45), checkOut: date(46), phone: '0907777777', email: 'new@example.com' }, 'contact-empty-old');
    assert.equal(fill.status, 201);
    assert.equal((await Guest.findById(emptyProfile._id)).email || '', '');

    const staffSession = await mongoose.startSession();
    try {
      await staffSession.withTransaction(async () => {
        const result = await reserveInSession({ roomId: room._id, checkInDate: date(47), checkOutDate: date(48), customerId: oldGuest._id }, staffSession, { userId: staffId });
        assert.equal(String(result.booking.guest), String(oldGuest._id));
        assert.equal(result.booking.guestSnapshot.email, 'old-a@example.com');
      });
    } finally { await staffSession.endSession(); }
    console.log('PASS: blank/different email with shared phone, isolated online Guest, no profile update, safe legacy GET/replay, no extra Guest on retry, staff-selected Guest');
    console.log('PASS: auth, publication, capacity, pricing, concurrent idempotency, collision, cancellation, invoice, replay, current status, staff race and scope');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === database) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
