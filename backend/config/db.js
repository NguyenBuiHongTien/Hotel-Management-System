// config/db.js
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    mongoose.set('strictQuery', true);

    const conn = await mongoose.connect(process.env.MONGODB_URL);
    // Required for durable idempotency, including deployments with autoIndex disabled.
    await require('../models/bookingRequestModel').createIndexes();
    await require('../models/reviewModel').createIndexes();
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ Error connecting to MongoDB: ${error.message}`);
    throw error;
  }
};

module.exports = connectDB;
