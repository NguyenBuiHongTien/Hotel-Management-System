const Booking = require('../models/bookingModel');
const Room = require('../models/roomModel');
const RoomType = require('../models/roomTypeModel');
const Guest = require('../models/guestModel');
const Invoice = require('../models/invoiceModel');
const { BOOKABLE_ROOM_STATUSES, buildBookingOverlapFilter } = require('../utils/bookingOverlap');
const { fail, cancellationPolicy } = require('../utils/integrationBooking');

// Shared by staff and website. Caller owns the MongoDB transaction.
async function reserveInSession(input, session, actor = {}) {
  const { roomId, checkInDate, checkOutDate, customerId, guestInfo } = input;
  const guests = Number(input.numberOfGuests || 1);
  const room = await Room.findById(roomId).session(session);
  if (!room) fail(404, 'Room not found');
  if (actor.client && room.isBookableOnline !== true) fail(404, 'Room is not published online');
  if (!BOOKABLE_ROOM_STATUSES.includes(room.status)) fail(409, 'Room is not bookable in its current status');
  const roomType = await RoomType.findById(room.roomType).session(session);
  if (!roomType) fail(404, 'Linked room type not found');
  if (!Number.isInteger(guests) || guests < 1 || guests > 10 || guests > roomType.capacity) {
    fail(400, 'Number of guests exceeds room capacity or allowed range');
  }
  const nights = Math.ceil((new Date(checkOutDate) - new Date(checkInDate)) / 86400000);
  if (!Number.isFinite(nights) || nights <= 0) fail(400, 'Check-out date must be after check-in date');

  // Every reservation, including staff bookings, writes this room document.
  // A concurrent transaction loses the write race and retries with a fresh snapshot.
  await Room.updateOne({ _id: roomId }, { $inc: { bookingVersion: 1 } }, { session });
  if (await Booking.findOne(buildBookingOverlapFilter({ roomId, checkInDate, checkOutDate })).session(session)) {
    fail(409, 'Room is already booked for these dates');
  }

  let guest;
  if (actor.client) {
    if (!guestInfo?.fullName || !guestInfo?.phoneNumber) fail(400, 'Online guest information is required');
    // Phone alone is not proof of identity. Keep this unverified contact separate.
    [guest] = await Guest.create([{
      fullName: guestInfo.fullName, phoneNumber: guestInfo.phoneNumber,
      email: guestInfo.email ?? '',
    }], { session });
  } else if (customerId) {
    guest = await Guest.findById(customerId).session(session);
    if (!guest) fail(404, 'Guest ID not found');
  } else if (guestInfo?.fullName && guestInfo?.phoneNumber) {
    guest = await Guest.findOne({ phoneNumber: guestInfo.phoneNumber }).session(session);
    if (!guest) {
      [guest] = await Guest.create([guestInfo], { session });
    } else {
      let changed = false;
      for (const field of ['email', 'address']) {
        if (guestInfo[field] && !guest[field]) { guest[field] = guestInfo[field]; changed = true; }
      }
      if (changed) await guest.save({ session });
    }
  } else fail(400, 'Either customerId or guestInfo is required');

  const [booking] = await Booking.create([{
    guest: guest._id, room: roomId, createdBy: actor.userId,
    source: actor.client ? 'hotelbooking' : 'staff', integrationClient: actor.client,
    contactSnapshotVersion: actor.client ? 1 : undefined,
    reference: actor.reference, note: input.note || '',
    guestSnapshot: actor.client ? {
      fullName: guestInfo.fullName,
      phoneNumber: guestInfo.phoneNumber,
      email: guestInfo.email ?? '',
    } : {
      fullName: guestInfo?.fullName || guest.fullName,
      phoneNumber: guestInfo?.phoneNumber || guest.phoneNumber,
      email: guestInfo?.email || guest.email || '',
    },
    nightlyRate: roomType.basePrice, checkInDate, checkOutDate,
    numberOfGuests: guests, totalPrice: roomType.basePrice * nights, status: 'confirmed',
  }], { session });
  return { booking, room, roomType, guest, nights };
}

async function cancelInSession(booking, session, { customer = false } = {}) {
  if (booking.status === 'cancelled') return booking;
  const invoice = await Invoice.findOne({ booking: booking._id }).session(session);
  const policy = cancellationPolicy(booking, invoice, customer);
  if (!policy.canCancel) fail(customer ? 409 : 400, policy.cancelReason);
  if (invoice?.paymentStatus === 'pending') {
    invoice.paymentStatus = 'cancelled';
    await invoice.save({ session });
  }
  booking.status = 'cancelled';
  return booking.save({ session });
}

module.exports = { reserveInSession, cancelInSession };
