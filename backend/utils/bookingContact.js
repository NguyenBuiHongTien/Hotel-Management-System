// Online contact is unverified input for this reservation, never a Guest identity.
// Legacy online snapshots may contain inherited email: quarantine until reviewed.
function bookingContact(booking) {
  if (booking?.source === 'hotelbooking') {
    const snapshot = booking.guestSnapshot;
    return {
      fullName: snapshot?.fullName || '',
      phoneNumber: snapshot?.phoneNumber || '',
      email: booking.contactSnapshotVersion === 1 ? (snapshot?.email ?? '') : '',
    };
  }
  return booking?.guest || {};
}

module.exports = { bookingContact };
