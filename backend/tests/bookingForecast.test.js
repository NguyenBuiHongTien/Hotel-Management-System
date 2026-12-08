const { LOOKBACK_DAYS, createBookingForecast } = require('../services/bookingForecast');

const DAY = 86400000;
const today = Date.parse('2026-06-01');
const now = today + 4 * 3600000;

function snapshot(day, booked, late) {
  const rooms = new Map();
  for (let index = 0; index < booked + late; index++) {
    rooms.set(index, { createdAt: day - (index < booked ? 16 : 1) * DAY, rate: 100 });
  }
  return { day, rooms };
}

test('uses pace weighting when it improves replay error on recent dates', () => {
  const history = Array.from({ length: LOOKBACK_DAYS }, (_, index) => {
    const offset = index - LOOKBACK_DAYS;
    return offset < -34
      ? snapshot(today + offset * DAY, 1, 1)
      : snapshot(today + offset * DAY, 7, 6);
  });
  const { models, forecast } = createBookingForecast(history, today, now, 20);
  expect(models).toMatchObject({ occupancy: 'pace', revenue: 'pace', validationDays: 28 });
  expect(models.validation.occupancyMae.pace).toBeLessThan(models.validation.occupancyMae.baseline);
  const highPace = forecast(snapshot(today + 7 * DAY, 7, 0));
  const lowPace = forecast(snapshot(today + 7 * DAY, 1, 0));
  expect(highPace.nights).toBeGreaterThan(lowPace.nights);
  expect(highPace.revenue).toBeGreaterThan(lowPace.revenue);
});

test('retains the baseline when replay finds no improvement', () => {
  const history = Array.from({ length: LOOKBACK_DAYS }, (_, index) =>
    snapshot(today + (index - LOOKBACK_DAYS) * DAY, 2, 2));
  const { models, forecast } = createBookingForecast(history, today, now, 4);
  expect(models).toMatchObject({ occupancy: 'baseline', revenue: 'baseline', validationDays: 28 });
  expect(forecast(snapshot(today + 7 * DAY, 3, 0))).toEqual({ nights: 1, revenue: 100 });
});
