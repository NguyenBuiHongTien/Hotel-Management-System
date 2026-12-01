const { createHmac } = require('node:crypto');
const jwt = require('jsonwebtoken');

const audience = 'hotelmaster-stay-review';
const signingKey = () => createHmac('sha256', process.env.JWT_SECRET).update(audience).digest();

function reviewInvitation(booking) {
  if (booking.status !== 'checked_out' || !process.env.JWT_SECRET) return null;
  const base = process.env.REVIEW_FRONTEND_URL || process.env.FRONTEND_URL?.split(',')[0]?.trim();
  if (!base) return null;
  try {
    const url = new URL('/review', base);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
      return null;
    }
    url.hash = jwt.sign({}, signingKey(), {
      algorithm: 'HS256', audience, subject: String(booking._id), expiresIn: '30d',
    });
    return url.href;
  } catch {
    return null;
  }
}

function invitedBooking(token) {
  if (typeof token !== 'string' || token.length > 2048 || !process.env.JWT_SECRET) return null;
  try {
    const { sub } = jwt.verify(token, signingKey(), { algorithms: ['HS256'], audience });
    return typeof sub === 'string' && /^[a-f\d]{24}$/i.test(sub) ? sub : null;
  } catch {
    return null;
  }
}

module.exports = { reviewInvitation, invitedBooking };

