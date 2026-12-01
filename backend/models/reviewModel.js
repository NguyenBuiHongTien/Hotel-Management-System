const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
  room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  roomType: { type: mongoose.Schema.Types.ObjectId, ref: 'RoomType', required: true },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  comment: { type: String, trim: true, maxlength: 1500, default: '' },
  hidden: { type: Boolean, default: false },
}, { timestamps: true });

schema.index({ roomType: 1, hidden: 1, createdAt: -1 });
schema.index({ room: 1, hidden: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.model('Review', schema);

