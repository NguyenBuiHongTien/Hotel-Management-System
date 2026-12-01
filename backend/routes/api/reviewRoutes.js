const express = require('express');
const Booking = require('../../models/bookingModel');
const Review = require('../../models/reviewModel');
const { protect, authorize } = require('../../middleware/authMiddleware');
const { invitedBooking } = require('../../utils/reviewInvitation');

const router = express.Router();

router.post('/submit', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { token, rating, comment = '' } = req.body || {};
  const bookingId = invitedBooking(token);
  if (!bookingId) return res.status(403).json({ message: 'This review link is invalid or has expired.' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || typeof comment !== 'string' || comment.trim().length > 1500) {
    return res.status(400).json({ message: 'Choose 1–5 stars and keep the comment under 1,500 characters.' });
  }

  const booking = await Booking.findOne({ _id: bookingId, status: 'checked_out' }).populate('room', 'roomType');
  if (!booking?.room?.roomType) return res.status(403).json({ message: 'This stay is not eligible for a review.' });

  try {
    await Review.create({ booking: booking._id, room: booking.room._id, roomType: booking.room.roomType, rating, comment });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return res.status(409).json({ message: 'A review has already been submitted for this stay.' });
  }
  return res.status(201).json({ message: 'Thank you for reviewing your stay.' });
});

router.get('/', protect, authorize('manager', 'receptionist'), async (req, res) => {
  const page = Number(req.query.page ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) {
    return res.status(400).json({ message: 'Invalid page.' });
  }
  const filter = req.user.role === 'manager' ? {} : { hidden: false };
  const limit = 25;
  const [reviews, total] = await Promise.all([
    Review.find(filter).select('room roomType rating comment hidden createdAt')
      .populate('room', 'roomNumber').populate('roomType', 'typeName')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Review.countDocuments(filter),
  ]);
  return res.json({ reviews, hasMore: page * limit < total });
});

router.patch('/:reviewId/visibility', protect, authorize('manager'), async (req, res) => {
  const hidden = req.body?.hidden;
  if (typeof hidden !== 'boolean') return res.status(400).json({ message: 'hidden must be a boolean.' });
  const review = await Review.findByIdAndUpdate(req.params.reviewId, { $set: { hidden } }, { new: true }).select('hidden');
  if (!review) return res.status(404).json({ message: 'Review not found.' });
  return res.json(review);
});

module.exports = router;

