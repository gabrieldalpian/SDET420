'use strict';
/** Forecast for a trip or a city, and the adverse weather check. */
const { requireUser, requireTrip } = require('../lib/auth');
const meteo = require('../lib/providers/openMeteo');
const places = require('../lib/places');
const trips = require('../lib/trips');
const { ADVICE } = require('../lib/weatherRules');
const { addDays, todayIn } = require('../lib/dates');

Parse.Cloud.define('getWeather', async (request) => {
  const { tripId, destinationId } = request.params;
  let trip = null;
  let destination;
  if (tripId) {
    const access = await requireTrip(request, tripId);
    trip = trips.tripJson(access.trip, access.role);
    destination = access.trip.get('destination');
  } else {
    requireUser(request);
    destination = await places.loadDestination(destinationId);
  }
  const forecast = await meteo.getForecast(places.centerOf(destination));
  return {
    destination: places.destinationJson(destination), trip, ...forecast,
    days: forecast.days.map((d) => ({ ...d, inTrip: !!trip && d.date >= trip.startDate && d.date <= trip.endDate })),
    horizon: forecast.days.length ? forecast.days[forecast.days.length - 1].date : null,
  };
});

/**
 * Look for adverse weather tomorrow at the destination of an ongoing (or about to start) trip.
 * Used by the app and by the scheduled job. With send=true, members get one alert per day.
 */
async function checkTripWeather(trip, { send, date } = {}) {
  const destination = trip.get('destination');
  const forecast = await meteo.getForecast(places.centerOf(destination));
  const tomorrow = date || addDays(todayIn(forecast.timezone), 1);
  if (tomorrow < trip.get('startDate') || tomorrow > trip.get('endDate')) {
    return { date: tomorrow, inTrip: false, adverse: [], sent: 0, duplicates: 0, fetchedAt: forecast.fetchedAt };
  }
  const day = forecast.days.find((d) => d.date === tomorrow);
  const adverse = day ? day.adverse : [];
  let sent = 0;
  let duplicates = 0;
  if (send && adverse.length) {
    const worst = adverse[0];
    const results = await trips.notifyMembers(trip, (userId) => ({
      type: 'weather_alert', title: `${destination.get('name')} tomorrow: ${worst.text.toLowerCase()}`,
      message: `${adverse.slice(1).map((a) => `${a.text}. `).join('')}${ADVICE[worst.kind]}`,
      route: `/trip/${trip.id}/weather`, dedupeKey: `weather:${trip.id}:${tomorrow}:${userId}`,
    }));
    sent = results.filter((r) => r.created).length;
    duplicates = results.length - sent;
  }
  return { date: tomorrow, inTrip: true, adverse: adverse.map((a) => ({ ...a, advice: ADVICE[a.kind] })), sent, duplicates, fetchedAt: forecast.fetchedAt };
}

Parse.Cloud.define('checkWeather', async (request) => {
  const { trip } = await requireTrip(request, request.params.tripId);
  const forecast = await trips.tripForecast(trip);
  const tomorrow = await checkTripWeather(trip, { send: true });
  return {
    tomorrow,
    days: forecast.days.filter((d) => d.adverse.length).map((d) => ({ date: d.date, adverse: d.adverse.map((a) => ({ ...a, advice: ADVICE[a.kind] })) })),
    checkedDays: forecast.days.length, available: forecast.available, horizon: forecast.horizon, fetchedAt: forecast.fetchedAt,
  };
});
module.exports = { checkTripWeather };
