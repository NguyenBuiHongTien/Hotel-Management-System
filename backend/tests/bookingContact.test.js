jest.mock('googleapis', () => ({ google: {
  auth: { OAuth2: jest.fn() }, gmail: jest.fn(),
} }));
const { google } = require('googleapis');
const { bookingContact } = require('../utils/bookingContact');
const notifications = require('../controllers/notificationController');
const send = jest.fn();
const methods = ['sendBookingConfirmation', 'sendCheckInEmail', 'sendCheckInReminderEmail', 'sendCheckOutReminderEmail', 'sendCheckoutInvoiceEmail', 'sendPaymentSuccessEmail'];

beforeEach(() => {
  google.auth.OAuth2.mockImplementation(() => ({ setCredentials: jest.fn() }));
  google.gmail.mockReturnValue({ users: { messages: { send } } });
  send.mockResolvedValue({});
  process.env.GOOGLE_CLIENT_ID = 'test';
  process.env.GOOGLE_CLIENT_SECRET = 'test';
  process.env.GMAIL_REFRESH_TOKEN = 'test';
  process.env.GMAIL_SENDER_EMAIL = 'hotel@example.com';
});
afterEach(() => {
  for (const key of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_SENDER_EMAIL']) delete process.env[key];
});

function fixture(email = '', version = 1) {
  return {
    _id: 'booking-test', source: 'hotelbooking', contactSnapshotVersion: version,
    guest: { fullName: 'Old A', phoneNumber: '0901234567', email: 'old-a@example.com' },
    guestSnapshot: { fullName: 'New B', phoneNumber: '0901234567', email },
    checkInDate: new Date('2099-12-20'), checkOutDate: new Date('2099-12-22'),
    numberOfGuests: 2, totalPrice: 1300000, room: { roomNumber: '101', roomType: { typeName: 'Suite' } },
    populate: jest.fn().mockResolvedValue(undefined),
  };
}
async function notify(method, booking) {
  const invoice = { booking, invoiceId: 'INV-TEST', totalAmount: 1300000, paymentStatus: 'paid', issueDate: new Date(), populate: jest.fn().mockResolvedValue(undefined) };
  return notifications[method](method.includes('Invoice') || method.includes('Payment') ? invoice : booking);
}

test.each(methods)('%s never falls back to Guest email when online email is blank', async method => {
  expect((await notify(method, fixture())).sent).toBe(false);
  expect(send).not.toHaveBeenCalled();
});
test.each(methods)('%s uses submitted snapshot contact for online booking', async method => {
  expect((await notify(method, fixture('new-b@example.com'))).sent).toBe(true);
  const raw = Buffer.from(send.mock.calls[0][0].requestBody.raw, 'base64url').toString('utf8');
  expect(raw).toContain('To: new-b@example.com');
  expect(raw).toContain('Hello New B');
  expect(raw).not.toContain('old-a@example.com');
});
test.each(methods)('%s suppresses legacy online contact until reviewed', async method => {
  const booking = fixture('old-a@example.com');
  delete booking.contactSnapshotVersion;
  expect((await notify(method, booking)).sent).toBe(false);
  expect(send).not.toHaveBeenCalled();
});
test('staff-selected Guest contact remains supported; missing online snapshots never fall back', async () => {
  const booking = fixture();
  booking.source = 'staff';
  expect(bookingContact(booking).email).toBe('old-a@example.com');
  expect((await notify('sendBookingConfirmation', booking)).sent).toBe(true);
  booking.source = 'hotelbooking';
  delete booking.guestSnapshot;
  expect(bookingContact(booking).email).toBe('');
});
