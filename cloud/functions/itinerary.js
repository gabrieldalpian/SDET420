'use strict';
/** Itinerary: generate, read, edit, optimise. */
const { MASTER, query, ref, create, tripAcl, findAll } = require('../lib/db');
const { requireTrip, requireId } = require('../lib/auth');
const { getConfig } = require('../lib/config');
const { invalid, notFound } = require('../lib/errors');
const { PACES, CATEGORIES } = require('../lib/constants');
const { listDays, toMinutes } = require('../lib/dates');
const { getHolidays } = require('../lib/providers/nager');
const geo = require('../lib/geo');
const planner = require('../lib/planner');
const places = require('../lib/places');
const trips = require('../lib/trips');
const v = require('../lib/validate');

function activityJson(a) {
  const att = a.get('attraction');
  return {
    id: a.id, title: a.get('title'), category: a.get('category'), startTime: a.get('startTime'), duration: a.get('duration'),
    order: a.get('order'), indoor: !!a.get('indoor'), latitude: a.get('latitude') ?? null, longitude: a.get('longitude') ?? null,
    notes: a.get('notes') || '', source: a.get('source'), attractionId: att ? att.id : null,
    imageUrl: (att && att.get && att.get('imageUrl')) || '',
  };
}
const asStop = (a) => ({
  row: a, id: a.id, name: a.get('title'), title: a.get('title'), category: a.get('category'), duration: a.get('duration'), startTime: a.get('startTime'),
  latitude: a.get('latitude'), longitude: a.get('longitude'), indoor: a.get('indoor'), attractionId: a.get('attraction') ? a.get('attraction').id : null,
});
const weatherOf = (f) => (f ? { label: f.label, icon: f.icon, minC: f.minC, maxC: f.maxC, rainChance: f.rainChance, wet: f.wet } : {});

const activitiesOfDay = (day) => query('Activity').equalTo('day', day).include('attraction').ascending('order').limit(100).find(MASTER);

async function readItinerary(trip, role) {
  const [days, activities, forecast, holidays] = await Promise.all([
    query('ItineraryDay').equalTo('trip', trip).ascending('date').limit(100).find(MASTER),
    findAll(query('Activity').equalTo('trip', trip).include('attraction')),
    trips.tripForecast(trip),
    getHolidays(trip.get('destination').get('countryCode'), trip.get('startDate'), trip.get('endDate')).catch(() => ({ days: [] })),
  ]);
  const byDay = new Map(days.map((d) => [d.get('date'), d]));
  const result = listDays(trip.get('startDate'), trip.get('endDate')).map((date) => {
    const day = byDay.get(date);
    const list = day ? activities.filter((a) => a.get('day').id === day.id).sort((a, b) => a.get('order') - b.get('order')) : [];
    const points = list.map(asStop).filter(geo.hasPoint);
    const live = forecast.days.find((f) => f.date === date);
    return {
      date, activities: list.map(activityJson), distanceKm: Math.round(geo.pathKm(points) * 10) / 10,
      weather: live ? weatherOf(live) : null, holidays: holidays.days.filter((h) => h.date === date).map((h) => h.name),
    };
  });
  return { trip: trips.tripJson(trip, role), days: result, weatherFetchedAt: forecast.fetchedAt, weatherAvailable: forecast.available, horizon: forecast.horizon };
}

Parse.Cloud.define('getItinerary', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId);
  return readItinerary(trip, role);
});

Parse.Cloud.define('generateItinerary', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId, 'editor');
  const { params } = request;
  const config = await getConfig();
  const interests = params.interests !== undefined ? v.interests(params.interests) : trip.get('interests') || [];
  const pace = v.pace(params.pace || trip.get('pace'));
  const dayStart = params.dayStart ? v.time(params.dayStart) : '09:30';
  if (toMinutes(dayStart) < 6 * 60 || toMinutes(dayStart) > 14 * 60) invalid('Start the day between 06:00 and 14:00.');
  v.tripDates(trip.get('startDate'), trip.get('endDate'));
  const dates = listDays(trip.get('startDate'), trip.get('endDate'));
  const destination = trip.get('destination');

  const [loaded, forecast, existing, existingDays] = await Promise.all([
    places.loadAttractions(destination), trips.tripForecast(trip),
    findAll(query('Activity').equalTo('trip', trip)), findAll(query('ItineraryDay').equalTo('trip', trip)),
  ]);
  if (!loaded.rows.length) notFound(`We found no sights near ${destination.get('name')}. You can add activities yourself.`);

  const dateOf = new Map(existingDays.map((d) => [d.id, d.get('date')]));
  const fixed = {};
  for (const a of existing.filter((x) => x.get('source') === 'manual')) {
    const date = dateOf.get(a.get('day').id);
    (fixed[date] = fixed[date] || []).push(asStop(a));
  }
  const weather = Object.fromEntries(forecast.days.map((d) => [d.date, d]));
  const center = places.centerOf(destination);
  const plan = planner.planTrip({
    dates, attractions: loaded.rows.map((a) => places.attractionJson(a, center)), interests, center, fixed, dayStart,
    dailyLimit: Math.min(PACES[pace], config.dailyActivityLimit), forecast: weather,
  });
  if (!plan.planned && !Object.keys(fixed).length) invalid('Nothing fits in these days. Start earlier or choose a calmer pace.');

  // Save the new plan first, then remove the old one: a failure in between never leaves the trip empty.
  const old = existing.filter((a) => a.get('source') === 'generated');
  const acl = tripAcl(trip.id);
  const rows = [];
  const days = await Promise.all(plan.days.map((d) => trips.getDay(trip, d.date)));
  for (const [i, planned] of plan.days.entries()) {
    const day = days[i];
    day.set('weather', weatherOf(weather[planned.date]));
    const stops = [
      ...planned.activities.map((a) => ({ startTime: a.startTime, make: a })),
      ...(fixed[planned.date] || []).map((f) => ({ startTime: f.startTime, keep: f.row })),
    ].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));
    stops.forEach((stop, order) => {
      if (stop.keep) { stop.keep.set('order', order); rows.push(stop.keep); return; }
      const a = stop.make;
      const row = new Parse.Object('Activity');
      row.setACL(acl);
      row.set({
        trip, day, attraction: ref('Attraction', a.id), title: a.name, category: a.category, startTime: a.startTime, duration: a.duration,
        order, indoor: a.indoor, latitude: a.latitude, longitude: a.longitude, notes: '', source: 'generated',
      });
      rows.push(row);
    });
  }
  const changed = [...days, ...rows];
  for (let i = 0; i < changed.length; i += 50) await Parse.Object.saveAll(changed.slice(i, i + 50), MASTER);
  for (let i = 0; i < old.length; i += 50) await Parse.Object.destroyAll(old.slice(i, i + 50), MASTER);
  trip.increment('itineraryVersion');
  await trip.save({ interests, pace }, MASTER);

  const version = trip.get('itineraryVersion');
  await trips.notifyMembers(trip, (userId) => ({
    type: 'itinerary_ready', title: 'Itinerary ready',
    message: `${trip.get('title')}: ${plan.planned} stops over ${dates.length} ${dates.length === 1 ? 'day' : 'days'}.`,
    route: `/trip/${trip.id}/itinerary`, dedupeKey: `itinerary:${trip.id}:${version}:${userId}`,
  }));
  return {
    ...(await readItinerary(trip, role)),
    generated: {
      planned: plan.planned, kept: Object.values(fixed).flat().length, source: loaded.source, placesFetchedAt: loaded.fetchedAt, stale: loaded.stale,
      wetDays: forecast.days.filter((d) => d.wet).map((d) => d.date), daysWithoutForecast: dates.filter((d) => !weather[d]).length,
    },
  };
});

function rejectOverlap(list) {
  const clash = planner.findOverlap(list);
  if (clash) invalid(`"${clash[0].title}" and "${clash[1].title}" overlap. Change the time or duration.`);
}

async function renumber(day) {
  const rows = await activitiesOfDay(day);
  rows.sort((a, b) => toMinutes(a.get('startTime')) - toMinutes(b.get('startTime')));
  const changed = rows.filter((r, i) => r.get('order') !== i && r.set('order', i));
  if (changed.length) await Parse.Object.saveAll(changed, MASTER);
}

async function loadActivity(trip, id) {
  const row = await query('Activity').include(['day', 'attraction']).equalTo('objectId', requireId(id, 'activity')).equalTo('trip', trip).first(MASTER);
  if (!row) notFound('Activity not found.');
  return row;
}

/** Add or edit one activity. Moving to another day = sending another `date`. */
Parse.Cloud.define('saveActivity', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId, 'editor');
  const { params } = request;
  const row = params.activityId ? await loadActivity(trip, params.activityId) : null;
  const oldDay = row ? row.get('day') : null;
  const date = params.date || (oldDay && oldDay.get('date'));
  v.day(date, 'Day');
  if (date < trip.get('startDate') || date > trip.get('endDate')) invalid('Choose a day inside the trip.');

  const attrs = {};
  if (params.attractionId) {
    const att = await query('Attraction').equalTo('objectId', requireId(params.attractionId, 'attraction')).first(MASTER);
    if (!att) notFound('Attraction not found.');
    const twin = await query('Activity').equalTo('trip', trip).equalTo('attraction', att).first(MASTER);
    if (twin && (!row || twin.id !== row.id)) invalid(`${att.get('name')} is already in this trip.`);
    Object.assign(attrs, {
      attraction: att, title: att.get('name'), category: att.get('category'), indoor: att.get('indoor'),
      latitude: att.get('latitude'), longitude: att.get('longitude'), duration: planner.minutesFor({ category: att.get('category') }),
    });
  }
  if (params.title !== undefined) attrs.title = v.text(params.title, 'Activity name', { max: 120 });
  if (params.category !== undefined) attrs.category = v.oneOf(params.category, Object.keys(CATEGORIES), 'category');
  if (params.notes !== undefined) attrs.notes = v.text(params.notes, 'Notes', { max: 1000, required: false });
  if (params.duration !== undefined) {
    if (!Number.isInteger(params.duration) || params.duration < 5 || params.duration > 720) invalid('Duration must be between 5 minutes and 12 hours.');
    attrs.duration = params.duration;
  }
  if (!row && !attrs.title) invalid('Activity name is required.');
  if (!row) {
    attrs.category = attrs.category || 'other';
    attrs.duration = attrs.duration || 60;
    if (attrs.indoor === undefined) attrs.indoor = CATEGORIES[attrs.category].indoor;
  }

  const day = await trips.getDay(trip, date);
  const others = (await activitiesOfDay(day)).filter((a) => !row || a.id !== row.id).map(asStop);
  const duration = attrs.duration || row.get('duration');
  if (params.startTime) attrs.startTime = v.time(params.startTime);
  else if (!row || (oldDay && oldDay.id !== day.id)) {
    // No time given: first gap of the day that fits.
    const point = attrs.attraction ? attrs : row ? asStop(row) : {};
    const { placed } = planner.schedule([{ ...point, name: '', category: 'food', duration }], { fixed: others, keepAll: true });
    if (!placed.length) invalid('That day is full. Choose another day or a shorter visit.');
    attrs.startTime = placed[0].startTime;
  }
  const startTime = attrs.startTime || row.get('startTime');
  if (toMinutes(startTime) + duration > 24 * 60) invalid('The activity must end before midnight.');
  rejectOverlap([...others, { title: attrs.title || row.get('title'), startTime, duration }]);

  // Touching a generated stop makes it yours: generating again will keep it.
  Object.assign(attrs, { day, source: 'manual' });
  let saved;
  if (row) saved = await row.save(attrs, MASTER);
  else saved = await create('Activity', { trip, order: others.length, notes: '', ...attrs }, tripAcl(trip.id));
  await renumber(day);
  if (oldDay && oldDay.id !== day.id) await renumber(oldDay);
  return { activity: activityJson(saved), ...(await readItinerary(trip, role)) };
});

Parse.Cloud.define('deleteActivity', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId, 'editor');
  const row = await loadActivity(trip, request.params.activityId);
  await row.destroy(MASTER);
  await renumber(row.get('day'));
  return readItinerary(trip, role);
});

/** Give every stop a new time in this order, keeping the time the day starts. */
async function applyOrder(day, rows) {
  const first = rows.map((r) => r.get('startTime')).sort()[0];
  const { placed, dropped } = planner.schedule(rows.map(asStop), { dayStart: first, keepAll: true });
  if (dropped.length) invalid('These stops do not fit in one day in that order.');
  placed.forEach((p, order) => p.row.set({ startTime: p.startTime, order, day }));
  await Parse.Object.saveAll(placed.map((p) => p.row), MASTER);
}

Parse.Cloud.define('reorderActivities', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId, 'editor');
  const { date, activityIds } = request.params;
  v.day(date, 'Day');
  const day = await query('ItineraryDay').equalTo('trip', trip).equalTo('date', date).first(MASTER);
  if (!day) notFound('That day has no plan yet.');
  const rows = await activitiesOfDay(day);
  const byId = new Map(rows.map((r) => [r.id, r]));
  if (!Array.isArray(activityIds) || activityIds.length !== rows.length || new Set(activityIds).size !== rows.length || activityIds.some((id) => !byId.has(id))) {
    invalid('The day changed in the meantime. Refresh and try again.');
  }
  if (rows.length) await applyOrder(day, activityIds.map((id) => byId.get(id)));
  return readItinerary(trip, role);
});

/** Group nearby stops. With `date`: shortest order for that day. Without: regroup all days. */
Parse.Cloud.define('optimizeItinerary', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId, 'editor');
  const { date } = request.params;
  if (date) v.day(date, 'Day');
  const days = (await query('ItineraryDay').equalTo('trip', trip).ascending('date').limit(100).find(MASTER)).filter((d) => !date || d.get('date') === date);
  const perDay = [];
  for (const day of days) perDay.push({ day, rows: await activitiesOfDay(day) });
  const length = (rows) => geo.pathKm(rows.map(asStop).filter(geo.hasPoint));
  const before = perDay.reduce((s, d) => s + length(d.rows), 0);

  let next;
  if (date || perDay.length < 2) {
    next = perDay.map(({ day, rows }) => ({ day, rows: planner.orderStops(rows.map(asStop)).map((s) => s.row) }));
  } else {
    // Only generated stops change day. What a person placed stays on its day.
    const movable = perDay.flatMap((d) => d.rows.filter((r) => r.get('source') === 'generated' && geo.hasPoint(asStop(r))));
    const cap = Math.max(1, Math.ceil(movable.length / perDay.length));
    const groups = planner.cluster(movable.map(asStop), perDay.length, cap);
    next = perDay.map(({ day, rows }) => {
      const stay = rows.filter((r) => !movable.includes(r));
      const wet = day.get('weather') && day.get('weather').wet;
      const share = (g) => (g.length ? g.filter((s) => s.indoor).length / g.length : 0);
      groups.sort((a, b) => (wet ? share(b) - share(a) : 0));
      const mine = groups.shift() || [];
      return { day, rows: planner.orderStops([...stay.map(asStop), ...mine]).map((s) => s.row) };
    });
  }
  const after = next.reduce((s, d) => s + length(d.rows), 0);
  const round = (n) => Math.round(n * 10) / 10;
  if (after >= before - 0.05) {
    return { ...(await readItinerary(trip, role)), optimized: { changed: false, beforeKm: round(before), afterKm: round(before) } };
  }
  for (const { day, rows } of next) if (rows.length) await applyOrder(day, rows);
  return { ...(await readItinerary(trip, role)), optimized: { changed: true, beforeKm: round(before), afterKm: round(after) } };
});
