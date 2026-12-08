// models/bookingModel.js
const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    guest: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Guest', 
        required: true 
    },
    room: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Room', 
        required: true 
    },
    createdBy: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User', 
        required: function () { return this.source !== 'hotelbooking'; }
    },
    source: { type: String, enum: ['staff', 'hotelbooking'], default: 'staff' },
    integrationClient: { type: String },
    // No default: old online records must not be mistaken for corrected snapshots.
    contactSnapshotVersion: { type: Number },
    reference: { type: String },
    note: { type: String, maxlength: 500, default: '' },
    nightlyRate: { type: Number, min: 0 },
    guestSnapshot: {
        fullName: String,
        phoneNumber: String,
        email: String
    },
    checkInDate: {
        type: Date, 
        required: true 
    },
    checkOutDate: { 
        type: Date, 
        required: true 
    },
    numberOfGuests: { 
        type: Number, 
        min: 1, 
        max: 10,
        default: 1 
    },
    totalPrice: { 
        type: Number, 
        required: true, 
        min: 0 
    },
    // pending: kept for legacy/manual data; new API bookings use 'confirmed'.
    status: {
        type: String,
        enum: ['pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show'],
        default: 'confirmed'
    },
    actualCheckInAt: Date,
    actualCheckOutAt: Date,
    lateArrivalReason: { type: String, trim: true, maxlength: 500 },
    noShow: {
        markedAt: Date,
        markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reason: { type: String, trim: true, maxlength: 500 },
    },
    reminders: {
        checkInReminderSentAt: {
            type: Date,
            default: null
        },
        checkOutReminderSentAt: {
            type: Date,
            default: null
        }
    }
}, { timestamps: true });

bookingSchema.pre('validate', function(next) {
  if (this.checkOutDate <= this.checkInDate) {
    return next(new Error('Check-out date must be after check-in date'));
  }
  return next();
});

bookingSchema.index({ room: 1, checkInDate: 1, checkOutDate: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ status: 1, checkInDate: 1, 'reminders.checkInReminderSentAt': 1 });
bookingSchema.index({ status: 1, checkOutDate: 1, 'reminders.checkOutReminderSentAt': 1 });

module.exports = mongoose.model('Booking', bookingSchema);
