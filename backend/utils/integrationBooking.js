const { normalizePhoneVN } = require('./phoneNormalize');

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

function todayVN(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

function stay(data, checkPast = true) {
  for (const key of ['checkIn', 'checkOut']) {
    const value = data[key];
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) {
      fail(400, `${key} must be a valid YYYY-MM-DD date`);
    }
  }
  const nights = (Date.parse(data.checkOut) - Date.parse(data.checkIn)) / 86400000;
  if (nights < 1 || nights > 30) fail(400, 'Stay must be between 1 and 30 nights');
  if (checkPast && data.checkIn < todayVN()) fail(400, 'Check-in cannot be in the past');
  if (!Number.isInteger(data.guests) || data.guests < 1 || data.guests > 10) {
    fail(400, 'guests must be an integer between 1 and 10');
  }
  return nights;
}

function normalizeBooking(data) {
  if (!data || typeof data !== 'object') fail(400, 'Booking body is required');
  const allowed = ['roomId', 'checkIn', 'checkOut', 'guests', 'guestName', 'phone', 'email', 'note'];
  if (Object.keys(data).some(key => !allowed.includes(key))) fail(400, 'Unknown booking field');
  if (typeof data.roomId !== 'string' || !/^[a-f\d]{24}$/i.test(data.roomId)) fail(400, 'Invalid roomId');
  const text = (key, max, required = false) => {
    const value = data[key] === undefined ? '' : data[key];
    if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
      fail(400, `Invalid ${key}`);
    }
    return value.trim();
  };
  const result = {
    roomId: data.roomId.toLowerCase(), checkIn: data.checkIn, checkOut: data.checkOut,
    guests: data.guests, guestName: text('guestName', 100, true),
    phone: normalizePhoneVN(text('phone', 25, true)), email: text('email', 200).toLowerCase(),
    note: text('note', 500),
  };
  if (!/^0\d{9,10}$/.test(result.phone)) fail(400, 'phone must normalize to 10-11 Vietnamese digits');
  if (result.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email)) fail(400, 'Invalid email');
  stay(result, false); // An old successful request must still be replayable after check-in.
  return result;
}

function cancellationPolicy(booking, invoice, customer = false) {
  if (booking.status === 'cancelled') return { canCancel: false, cancelReasonCode: 'ALREADY_CANCELLED', cancelReason: 'Booking is already cancelled' };
  if (booking.status === 'no_show') return { canCancel: false, cancelReasonCode: 'NO_SHOW', cancelReason: 'Booking was marked as a no-show' };
  if (!['confirmed', 'pending'].includes(booking.status)) {
    return { canCancel: false, cancelReasonCode: 'BOOKING_STARTED', cancelReason: 'Cannot cancel a booking that has checked in or out' };
  }
  if (invoice?.paymentStatus === 'paid') {
    return { canCancel: false, cancelReasonCode: 'INVOICE_PAID', cancelReason: 'Cannot cancel: invoice is already paid' };
  }
  if (customer && new Date(booking.checkInDate).toISOString().slice(0, 10) <= todayVN()) {
    return { canCancel: false, cancelReasonCode: 'CANCELLATION_DEADLINE_PASSED', cancelReason: 'Online cancellation is only allowed before the check-in date' };
  }
  return { canCancel: true, cancelReasonCode: null, cancelReason: null };
}

module.exports = { fail, stay, normalizeBooking, cancellationPolicy, todayVN };
