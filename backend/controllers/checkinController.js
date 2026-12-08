const asyncHandler = require('express-async-handler');
const Booking = require('../models/bookingModel');
const Room = require('../models/roomModel');
const Invoice = require('../models/invoiceModel');
const Maintenance = require('../models/maintenanceModel');
const mongoose = require('mongoose');
const { sendCheckInEmail, sendCheckoutInvoiceEmail } = require('./notificationController');
const { fail, todayVN } = require('../utils/integrationBooking');

/**
 * @desc    Check-in
 * @route   POST /api/checkin
 * @access  Private (Receptionist)
 */
const checkIn = asyncHandler(async (req, res) => {
  const { bookingId, lateArrivalReason } = req.body;
  const now = new Date();

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }
    if (booking.status !== 'confirmed') {
      res.status(400);
      throw new Error(`Booking status is '${booking.status}'; check-in is not allowed`);
    }

    const today = todayVN(now);
    const arrival = todayVN(booking.checkInDate);
    const departure = todayVN(booking.checkOutDate);
    if (today < arrival) fail(409, 'Check-in is too early. Reschedule the booking first.');
    if (today >= departure) fail(409, 'The scheduled stay has ended. Check-in is closed.');
    if (today > arrival && !lateArrivalReason) fail(400, 'Enter a reason to confirm late check-in.');

    const room = await Room.findById(booking.room).session(session);
    if (!room) {
      res.status(404);
      throw new Error('Room linked to booking not found');
    }
    if (room.status !== 'available') {
      res.status(400);
      let hint = '';
      if (room.status === 'dirty' || room.status === 'cleaning') {
        hint =
          ' Housekeeping must finish cleaning and set the room to "available" before check-in (booking while dirty/cleaning is advance booking only).';
      } else if (room.status === 'maintenance') {
        hint =
          ' Complete maintenance and set the room to "available" (or the appropriate workflow status) before accepting guests.';
      } else if (room.status === 'occupied') {
        hint =
          ' Room is marked occupied; verify booking/room data or complete check-out first if this is a data issue.';
      }
      throw new Error(
        `Room status is '${room.status}'; check-in is only allowed when the room is 'available'.${hint}`
      );
    }

    await Room.findByIdAndUpdate(booking.room, { status: 'occupied' }).session(session);

    booking.status = 'checked_in';
    booking.actualCheckInAt = now;
    if (today > arrival) booking.lateArrivalReason = lateArrivalReason;
    await booking.save({ session });

    await session.commitTransaction();

    let emailResult = { sent: false, reason: 'booking_not_found_after_checkin' };
    try {
      const bookingForEmail = await Booking.findById(booking._id).populate([
        { path: 'guest' },
        { path: 'room', populate: { path: 'roomType' } },
      ]);
      if (bookingForEmail) {
        emailResult = await sendCheckInEmail(bookingForEmail);
      } else {
        console.warn(
          `[email] Could not reload booking after check-in, bookingId=${booking._id}`
        );
      }
    } catch (mailErr) {
      console.error(`[email] Check-in email send failed, bookingId=${booking._id}:`, mailErr.message);
      emailResult = { sent: false, reason: 'email_send_failed', error: mailErr.message };
    }

    res.json({
      ...booking.toObject(),
      email: emailResult,
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    session.endSession();
  }
});

/**
 * @desc    Check-out
 * @route   POST /api/checkout
 * @access  Private (Receptionist)
 */
const checkOut = asyncHandler(async (req, res) => {
  const { bookingId } = req.body;
  const now = new Date();

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      res.status(404);
      throw new Error('Booking not found');
    }
    if (booking.status !== 'checked_in') {
      res.status(400);
      throw new Error(`Booking status is '${booking.status}'; check-out is not allowed`);
    }

    const openMaintenance = await Maintenance.exists({
      room: booking.room, status: { $in: ['reported', 'in_progress'] },
    }).session(session);
    await Room.findByIdAndUpdate(booking.room, {
      status: openMaintenance ? 'maintenance' : 'dirty',
    }).session(session);

    booking.status = 'checked_out';
    booking.actualCheckOutAt = now;

    const invoice = await Invoice.findOneAndUpdate(
      { booking: booking._id },
      {
        $setOnInsert: {
          booking: booking._id,
          totalAmount: booking.totalPrice,
          issueDate: now,
          paymentStatus: 'pending',
        },
      },
      { new: true, upsert: true, runValidators: true, session }
    );

    await booking.save({ session });

    await session.commitTransaction();

    let emailResult = { sent: false, reason: 'invoice_not_found_after_checkout' };
    try {
      const invoiceForEmail = await Invoice.findById(invoice._id).populate({
        path: 'booking',
        populate: [
          { path: 'guest' },
          { path: 'room', populate: { path: 'roomType' } },
        ],
      });
      if (invoiceForEmail) {
        emailResult = await sendCheckoutInvoiceEmail(invoiceForEmail);
      } else {
        console.warn(
          `[email] Invoice not found after checkout, invoiceId=${invoice._id}`
        );
      }
    } catch (mailErr) {
      console.error(`[email] Checkout email send failed, invoiceId=${invoice._id}:`, mailErr.message);
      emailResult = { sent: false, reason: 'email_send_failed', error: mailErr.message };
    }

    res.json({
      message: 'Check-out successful; invoice created.',
      booking,
      invoice,
      email: emailResult,
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    session.endSession();
  }
});

const markNoShow = asyncHandler(async (req, res) => {
  const { bookingId, reason } = req.body;
  const now = new Date();
  const booking = await mongoose.connection.transaction(async session => {
    const row = await Booking.findById(bookingId).session(session);
    if (!row) fail(404, 'Booking not found');
    if (row.status === 'no_show') return row;
    if (row.status !== 'confirmed') fail(409, 'Only a confirmed booking can be marked as a no-show.');
    if (todayVN(row.checkInDate) >= todayVN(now)) {
      fail(409, 'A booking can be marked as a no-show after its scheduled arrival day.');
    }

    row.status = 'no_show';
    row.noShow = { markedAt: now, markedBy: req.user._id, reason };
    await row.save({ session });
    await Invoice.updateOne(
      { booking: row._id, paymentStatus: 'pending' },
      { $set: { paymentStatus: 'cancelled' } },
      { session },
    );
    return row;
  });
  res.json(booking);
});

module.exports = {
  checkIn,
  checkOut,
  markNoShow,
};
