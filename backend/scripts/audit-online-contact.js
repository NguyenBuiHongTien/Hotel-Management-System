// Read-only summary. Never print guest contact details or mutate legacy records.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const Booking = require('../models/bookingModel');
const BookingRequest = require('../models/bookingRequestModel');

async function main() {
  try {
    await mongoose.connect(process.env.MONGODB_URL, { serverSelectionTimeoutMS: 10000 });
    const legacy = { source: 'hotelbooking', contactSnapshotVersion: { $ne: 1 } };
    const ids = await Booking.find(legacy).select('_id').lean();
    console.log(JSON.stringify({
      onlineBookings: await Booking.countDocuments({ source: 'hotelbooking' }),
      legacyOnlineBookingsRequiringReview: ids.length,
      legacySnapshotsWithEmail: await Booking.countDocuments({ ...legacy, 'guestSnapshot.email': { $type: 'string', $ne: '' } }),
      cachedReceiptsForLegacyBookings: await BookingRequest.countDocuments({ booking: { $in: ids.map(row => row._id) } }),
      action: 'Read-only audit; legacy online email is suppressed by corrected API and notification code. No records changed.',
    }, null, 2));
  } finally { await mongoose.disconnect(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
