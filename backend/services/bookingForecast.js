const DAY = 86400000;
const HISTORY_DAYS = 56;
const BACKTEST_DAYS = 28;
const OUTLOOK_DAYS = 14;
const MIN_WEEKDAY_SAMPLES = 4;
const MIN_VALIDATION_DAYS = 14;
const LOOKBACK_DAYS = HISTORY_DAYS + BACKTEST_DAYS + OUTLOOK_DAYS - 1;

function bookingSignals(reservations, cutoff) {
  let booked = 0;
  let recent = 0;
  let pickup = 0;
  let pickupRevenue = 0;
  for (const { createdAt, rate } of reservations.values()) {
    if (createdAt == null) continue;
    if (createdAt > cutoff) {
      pickup++;
      pickupRevenue += rate;
    } else {
      booked++;
      if (createdAt > cutoff - 7 * DAY) recent++;
    }
  }
  return { booked, recent, pickup, pickupRevenue };
}

function estimatePickups(history, target, asOf, cutoff, current, capacity) {
  const comparable = history.filter(({ day }) => day < asOf && day >= asOf - HISTORY_DAYS * DAY
    && (target - day) % (7 * DAY) === 0);
  if (comparable.length < MIN_WEEKDAY_SAMPLES) return null;

  const scale = Math.max(1, capacity * 0.15);
  let totalPickup = 0;
  let totalRevenue = 0;
  let weightedPickup = 0;
  let weightedRevenue = 0;
  let weights = 0;
  for (const sample of comparable) {
    const snapshot = bookingSignals(sample.rooms, cutoff - (target - sample.day));
    const paceDistance = (Math.abs(current.booked - snapshot.booked) + Math.abs(current.recent - snapshot.recent)) / scale;
    const ageWeeks = (asOf - sample.day) / (7 * DAY);
    const weight = (1 / (1 + paceDistance)) * (1 / (1 + ageWeeks / 4));
    totalPickup += snapshot.pickup;
    totalRevenue += snapshot.pickupRevenue;
    weightedPickup += snapshot.pickup * weight;
    weightedRevenue += snapshot.pickupRevenue * weight;
    weights += weight;
  }
  return {
    baseline: capPickup(totalPickup / comparable.length, totalRevenue / comparable.length, current.booked, capacity),
    adjusted: capPickup(weightedPickup / weights, weightedRevenue / weights, current.booked, capacity),
  };
}

function capPickup(nights, revenue, booked, capacity) {
  const remaining = Math.max(0, capacity - booked);
  return nights > remaining ? { nights: remaining, revenue: revenue * remaining / nights } : { nights, revenue };
}

function validateModels(history, today, now, capacity) {
  let validationDays = 0;
  let comparisons = 0;
  let baselineNights = 0;
  let adjustedNights = 0;
  let baselineRevenue = 0;
  let adjustedRevenue = 0;

  for (const target of history.slice(-BACKTEST_DAYS)) {
    let compared = false;
    for (let lead = 0; lead < OUTLOOK_DAYS; lead++) {
      const asOf = target.day - lead * DAY;
      const cutoff = now - (today - asOf);
      const observed = bookingSignals(target.rooms, cutoff);
      const estimate = estimatePickups(history, target.day, asOf, cutoff, observed, capacity);
      if (!estimate) continue;
      compared = true;
      comparisons++;
      baselineNights += Math.abs(estimate.baseline.nights - observed.pickup);
      adjustedNights += Math.abs(estimate.adjusted.nights - observed.pickup);
      baselineRevenue += Math.abs(estimate.baseline.revenue - observed.pickupRevenue);
      adjustedRevenue += Math.abs(estimate.adjusted.revenue - observed.pickupRevenue);
    }
    if (compared) validationDays++;
  }

  // This replay only reconstructs retained bookings with known creation times.
  return {
    occupancy: validationDays >= MIN_VALIDATION_DAYS && adjustedNights < baselineNights * 0.99 ? 'pace' : 'baseline',
    revenue: validationDays >= MIN_VALIDATION_DAYS && adjustedRevenue < baselineRevenue * 0.99 ? 'pace' : 'baseline',
    validationDays,
    validation: comparisons ? {
      comparisons,
      occupancyMae: {
        baseline: baselineNights * 100 / (comparisons * capacity),
        pace: adjustedNights * 100 / (comparisons * capacity),
      },
      roomRevenueMae: {
        baseline: baselineRevenue / comparisons,
        pace: adjustedRevenue / comparisons,
      },
    } : null,
  };
}

function createBookingForecast(history, today, now, capacity) {
  const models = validateModels(history, today, now, capacity);
  return {
    models,
    forecast(target) {
      const current = bookingSignals(target.rooms, now);
      current.booked = target.rooms.size;
      const estimate = estimatePickups(history, target.day, today, now, current, capacity);
      if (!estimate) return null;
      return {
        nights: (models.occupancy === 'pace' ? estimate.adjusted : estimate.baseline).nights,
        revenue: (models.revenue === 'pace' ? estimate.adjusted : estimate.baseline).revenue,
      };
    },
  };
}

module.exports = { LOOKBACK_DAYS, HISTORY_DAYS, OUTLOOK_DAYS, MIN_WEEKDAY_SAMPLES, createBookingForecast };
