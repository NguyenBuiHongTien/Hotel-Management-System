jest.mock('../config/db', () => jest.fn());
jest.mock('../app', () => jest.fn());
jest.mock('../services/bookingReminderService', () => ({
  startBookingReminderScheduler: jest.fn(),
}));

const connectDB = require('../config/db');
const createApp = require('../app');
const { startBookingReminderScheduler } = require('../services/bookingReminderService');
const startServer = require('../server');

test('does not open HTTP server until MongoDB connects', async () => {
  let resolveDB;
  connectDB.mockReturnValue(new Promise((resolve) => { resolveDB = resolve; }));
  const listen = jest.fn();
  createApp.mockReturnValue({ listen });
  const startup = startServer();
  expect(createApp).not.toHaveBeenCalled();
  expect(startBookingReminderScheduler).not.toHaveBeenCalled();
  resolveDB();
  await startup;
  expect(listen).toHaveBeenCalledTimes(1);
});

test('does not start HTTP server or scheduler if MongoDB connection fails', async () => {
  connectDB.mockRejectedValue(new Error('DB unavailable'));
  await expect(startServer()).rejects.toThrow('DB unavailable');
  expect(createApp).not.toHaveBeenCalled();
  expect(startBookingReminderScheduler).not.toHaveBeenCalled();
});
