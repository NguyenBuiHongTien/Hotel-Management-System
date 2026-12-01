// Additive demo fixtures: never delete or reset existing records.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const User = require('../models/userModel');
const RoomType = require('../models/roomTypeModel');
const Room = require('../models/roomModel');
const Guest = require('../models/guestModel');
const Booking = require('../models/bookingModel');
const Invoice = require('../models/invoiceModel');
const Maintenance = require('../models/maintenanceModel');
const id = label => new mongoose.Types.ObjectId(createHash('sha256').update(`hotel-demo-v1:${label}`).digest('hex').slice(0, 24));
const day = offset => {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return new Date(Date.parse(today) + offset * 86400000);
};
async function main() {
  try {
    await mongoose.connect(process.env.MONGODB_URL, { serverSelectionTimeoutMS: 10000 });
    const users = {};
    const credentials = [];
    for (const role of ['manager', 'receptionist', 'accountant', 'housekeeper', 'maintenance']) {
      const email = `${role}@hotel.com`;
      users[role] = await User.findOneAndUpdate({ email }, { $setOnInsert: {
        name: `Demo ${role}`, email, role, password: await bcrypt.hash('HotelDemo1', 10),
      } }, { upsert: true, new: true, setDefaultsOnInsert: true }).select('+password');
      credentials.push({ email, demoPasswordMatches: await bcrypt.compare('HotelDemo1', users[role].password) });
    }
    const definitions = [
      ['Single', 500000, 1, 101, 110], ['Double', 800000, 2, 201, 210],
      ['Twin', 850000, 2, 301, 305], ['Suite', 1500000, 4, 401, 403],
      ['Deluxe', 1200000, 3, 501, 505],
    ];
    const rooms = {};
    for (const [typeName, basePrice, capacity, first, last] of definitions) {
      const type = await RoomType.findOneAndUpdate({ typeName }, { $setOnInsert: {
        typeName, basePrice, capacity, description: `Demo ${typeName} room`, amenities: ['wifi', 'tv', 'ac', 'minibar'],
      } }, { upsert: true, new: true, setDefaultsOnInsert: true });
      for (let n = first; n <= last; n++) {
        const status = ({ 202: 'occupied', 203: 'dirty', 304: 'cleaning', 505: 'maintenance' })[n] || 'available';
        rooms[n] = await Room.findOneAndUpdate({ roomNumber: String(n) }, { $setOnInsert: {
          roomNumber: String(n), floor: String(n).slice(0, 1), roomType: type._id,
          status, isBookableOnline: true,
        } }, { upsert: true, new: true, setDefaultsOnInsert: true });
      }
    }
    const scenarios = [
      ['future-arrival', 201, 1, 3, 'confirmed', 'pending'],
      ['in-house', 202, -1, 2, 'checked_in', 'pending'],
      ['past-stay', 203, -5, -3, 'checked_out', 'paid'],
      ['cancelled', 204, 4, 6, 'cancelled', 'cancelled'],
      ['future-booking', 205, 10, 12, 'confirmed', null],
    ];
    const fixtures = [];
    for (const [label, number, start, end, status, invoiceStatus] of scenarios) {
      const guest = await Guest.findOneAndUpdate({ _id: id(`guest:${label}`) }, { $setOnInsert: {
        fullName: `Demo ${label}`, phoneNumber: '0900000000', email: '',
      } }, { upsert: true, new: true, setDefaultsOnInsert: true });
      const type = await RoomType.findById(rooms[number].roomType);
      const booking = await Booking.findOneAndUpdate({ _id: id(`booking:${label}`) }, { $setOnInsert: {
        guest: guest._id, room: rooms[number]._id, createdBy: users.receptionist._id,
        source: 'staff', checkInDate: day(start), checkOutDate: day(end), numberOfGuests: 2,
        totalPrice: type.basePrice * (end - start), nightlyRate: type.basePrice, status,
        note: `Demo fixture: ${label}`, guestSnapshot: { fullName: guest.fullName, phoneNumber: guest.phoneNumber, email: '' },
      } }, { upsert: true, new: true, setDefaultsOnInsert: true });
      if (invoiceStatus) await Invoice.findOneAndUpdate({ booking: booking._id }, { $setOnInsert: {
        invoiceId: `DEMO-${label.toUpperCase()}`, booking: booking._id,
        totalAmount: booking.totalPrice, paymentStatus: invoiceStatus, paymentMethod: 'cash',
      } }, { upsert: true, new: true, setDefaultsOnInsert: true });
      fixtures.push({ label, bookingId: String(booking._id), room: number, status: booking.status, checkIn: booking.checkInDate.toISOString().slice(0, 10), checkOut: booking.checkOutDate.toISOString().slice(0, 10) });
    }
    await Maintenance.findOneAndUpdate({ _id: id('maintenance:505') }, { $setOnInsert: {
      room: rooms[505]._id, reportedBy: users.receptionist._id, assignedTo: users.maintenance._id,
      issueDescription: 'Demo: inspect air conditioning in room 505', priority: 'medium', status: 'reported',
    } }, { upsert: true, new: true, setDefaultsOnInsert: true });
    const folder = path.resolve(__dirname, '../../.local');
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'demo-management.json'), JSON.stringify({
      createdAt: new Date().toISOString(), fixtures,
      websiteRooms: [206, 207].map(number => ({ number, roomId: String(rooms[number]._id) })),
      checkIn: day(7).toISOString().slice(0, 10), checkOut: day(9).toISOString().slice(0, 10),
    }, null, 2));
    console.log(JSON.stringify({ credentials, counts: {
      users: await User.countDocuments(), roomTypes: await RoomType.countDocuments(), rooms: await Room.countDocuments(),
      onlineRooms: await Room.countDocuments({ isBookableOnline: true }), guests: await Guest.countDocuments(),
      bookings: await Booking.countDocuments(), invoices: await Invoice.countDocuments(),
      maintenance: await Maintenance.countDocuments(),
    }, fixtures, manifest: '.local/demo-management.json' }, null, 2));
  } finally { await mongoose.disconnect(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
