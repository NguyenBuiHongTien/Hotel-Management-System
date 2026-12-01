const { createHash, timingSafeEqual } = require('node:crypto');
const digest = value => createHash('sha256').update(value).digest();

module.exports = (req, res, next) => {
  const token = process.env.HOTEL_BOOKING_API_KEY;
  // Fail closed: not configured means the integration is disabled.
  if (!token || token.length < 32) return res.status(503).json({ message: 'HotelBooking integration is not configured' });
  const supplied = req.get('Authorization') || '';
  if (!supplied.startsWith('Bearer ') || !timingSafeEqual(digest(supplied.slice(7)), digest(token))) {
    return res.status(401).json({ message: 'Invalid integration credentials' });
  }
  req.integrationClient = 'hotelbooking';
  res.set('Cache-Control', 'no-store');
  next();
};
