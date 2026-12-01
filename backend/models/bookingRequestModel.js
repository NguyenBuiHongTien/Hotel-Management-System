const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  client: { type: String, required: true },
  key: { type: String, required: true },
  hash: { type: String, required: true },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  response: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true });
schema.index({ client: 1, key: 1 }, { unique: true });
module.exports = mongoose.model('BookingRequest', schema);
