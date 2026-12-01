const request = require('supertest');
const createApp = require('../app');
const { normalizeBooking, stay, cancellationPolicy } = require('../utils/integrationBooking');

const prefix = '/api/integrations/hotel-booking';
const key = 'test-integration-key-with-at-least-32-characters';
const payload = { roomId: '123456789012345678901234', checkIn: '2099-12-20', checkOut: '2099-12-22', guests: 2, guestName: 'An', phone: '+84 901 234 567' };

afterEach(() => { delete process.env.HOTEL_BOOKING_API_KEY; });

test('integration fails closed when not configured', async () => {
  delete process.env.HOTEL_BOOKING_API_KEY;
  expect((await request(createApp()).get(`${prefix}/rooms`)).status).toBe(503);
});

test('all five endpoints require the service credential', async () => {
  process.env.HOTEL_BOOKING_API_KEY = key;
  const app = createApp();
  for (const [method, path] of [['get', '/rooms'], ['get', '/rooms/available'], ['post', '/bookings'], ['get', '/bookings/123456789012345678901234'], ['post', '/bookings/123456789012345678901234/cancel']]) {
    expect((await request(app)[method](`${prefix}${path}`)).status).toBe(401);
  }
  expect((await request(app).get(`${prefix}/rooms`).set('Authorization', 'Bearer wrong')).status).toBe(401);
});

test('authorized invalid requests fail before database access', async () => {
  process.env.HOTEL_BOOKING_API_KEY = key;
  const app = createApp();
  expect((await request(app).get(`${prefix}/rooms/available?checkIn=2026-02-30&checkOut=2026-03-02&guests=2`).auth(key, { type: 'bearer' })).status).toBe(400);
  expect((await request(app).post(`${prefix}/bookings`).auth(key, { type: 'bearer' }).send(payload)).status).toBe(400);
  expect((await request(app).get(`${prefix}/bookings/invalid`).auth(key, { type: 'bearer' })).status).toBe(404);
});

test('normalizes inputs and rejects invalid capacity, dates, phone and client-supplied price', () => {
  expect(normalizeBooking(payload).phone).toBe('0901234567');
  for (const override of [{ guests: 0 }, { guests: 1.5 }, { checkOut: payload.checkIn }, { checkIn: '2099-02-30' }, { phone: '12345678' }, { totalPrice: 1 }]) {
    expect(() => normalizeBooking({ ...payload, ...override })).toThrow();
  }
  expect(() => stay({ ...payload, checkIn: '2020-01-01', checkOut: '2020-01-03' })).toThrow(/past/);
});

test('cancellation policy handles paid, started, deadline and cancelled bookings', () => {
  const booking = { status: 'confirmed', checkInDate: new Date('2099-12-20') };
  expect(cancellationPolicy(booking, null, true).canCancel).toBe(true);
  expect(cancellationPolicy(booking, { paymentStatus: 'paid' }, true).cancelReasonCode).toBe('INVOICE_PAID');
  expect(cancellationPolicy({ ...booking, status: 'checked_in' }, null, true).canCancel).toBe(false);
  expect(cancellationPolicy({ ...booking, checkInDate: new Date('2020-01-01') }, null, true).cancelReasonCode).toBe('CANCELLATION_DEADLINE_PASSED');
  expect(cancellationPolicy({ ...booking, status: 'cancelled' }, null, true).cancelReasonCode).toBe('ALREADY_CANCELLED');
});
