// Seed THROUGH CAP so recovery/access mapping is real; never fake a SQLite booking.
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, randomBytes } = require('node:crypto');
const folder = path.resolve(__dirname, '../.local');
const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'demo-management.json'), 'utf8'));
const file = path.join(folder, 'demo-booking.json');
const base = process.env.HOTEL_BOOKING_URL || 'http://localhost:4004';
const records = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : manifest.websiteRooms.map((room, index) => ({
  scenario: index === 0 ? 'confirmed' : 'cancelled', requestId: randomUUID(), accessToken: randomBytes(24).toString('hex'),
  payload: { roomId: room.roomId, checkIn: manifest.checkIn, checkOut: manifest.checkOut,
    guests: 2, guestName: index === 0 ? 'Demo Online Confirmed' : 'Demo Online Cancelled',
    phone: '0901111222', email: '', note: 'Demo created through HotelBooking CAP' },
}));
const save = () => fs.writeFileSync(file, JSON.stringify(records, null, 2));
async function post(action, body) {
  const response = await fetch(`${base}/hotel/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const data = await response.json();
  if (!response.ok) throw new Error(`${action}: ${response.status} ${data.error?.message || 'Failed'}`);
  return data;
}
async function main() {
  save(); // Persist recovery keys BEFORE making any request; retries reuse these keys.
  for (const row of records) {
    let receipt;
    if (row.reference) receipt = await post('lookupBooking', { reference: row.reference, accessToken: row.accessToken });
    else receipt = await post('createBooking', { ...row.payload, requestId: row.requestId, accessToken: row.accessToken });
    row.reference = receipt.reference;
    save();
    if (row.scenario === 'cancelled' && receipt.status !== 'cancelled') {
      receipt = await post('cancelBooking', { reference: row.reference, accessToken: row.accessToken });
    }
    row.receipt = receipt;
    save();
    console.log(JSON.stringify({ scenario: row.scenario, reference: row.reference, status: receipt.status, totalPrice: receipt.totalPrice }));
  }
  console.log('Lookup secrets saved locally in .local/demo-booking.json (gitignored).');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
