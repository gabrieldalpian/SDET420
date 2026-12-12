'use strict';
/** Create, read, update, delete trips. */
const { MASTER, query, create, tripAcl, findAll } = require('../lib/db');
const { requireUser, requireTrip } = require('../lib/auth');
const { invalid, fail } = require('../lib/errors');
const { addDays, diffDays } = require('../lib/dates');
const money = require('../lib/money');
const { getRate } = require('../lib/providers/frankfurter');
const { getHolidays } = require('../lib/providers/nager');
const places = require('../lib/places');
const trips = require('../lib/trips');
const { loadPreferences } = require('./profile');
const { featuredDestinations, matches, favoriteIds } = require('./discovery');
const v = require('../lib/validate');

const CONFIRM_NEEDED = 1002;

/** Trips the user owns or joined: [{ trip, role }] */
async function tripsOf(user) {
  const memberships = await query('TripMember').equalTo('user', user).equalTo('status', 'accepted').limit(500).find(MASTER);
  const roles = new Map(memberships.map((m) => [m.get('trip').id, m.get('role')]));
  const rows = await query('Trip').containedIn('objectId', [...roles.keys()]).include('destination').ascending('startDate').limit(500).find(MASTER);
  return rows.map((trip) => ({ trip, role: trip.get('owner').id === user.id ? 'owner' : roles.get(trip.id) }));
}
async function invitationsOf(user) {
  const rows = await query('TripMember').equalTo('user', user).equalTo('status', 'pending')
    .include(['trip', 'trip.destination', 'invitedBy']).descending('updatedAt').limit(50).find(MASTER);
  return rows.filter((m) => m.get('trip') && m.get('trip').get('destination')).map((m) => {
    const trip = m.get('trip');
    const destination = places.destinationJson(trip.get('destination'));
    return {
      id: m.id, role: m.get('role'), invitedBy: (m.get('invitedBy') && m.get('invitedBy').get('displayName')) || 'A traveller',
      trip: { title: trip.get('title'), startDate: trip.get('startDate'), endDate: trip.get('endDate'), destination: { name: destination.name, country: destination.country, imageUrl: destination.imageUrl } },
    };
  });
}

Parse.Cloud.define('getHome', async (request) => {
  const user = requireUser(request);
  const [mine, invitations, unread, prefs, favs] = await Promise.all([
    tripsOf(user), invitationsOf(user),
    query('Notification').equalTo('recipient', user).doesNotExist('readAt').count(MASTER),
    loadPreferences(user), favoriteIds(user),
  ]);
  const upcoming = mine.map(({ trip, role }) => trips.tripJson(trip, role)).filter((t) => t.status !== 'past');
  let recommended = [];
  let recommendationsError = null;
  try {
    const interests = prefs.get('interests') || [];
    const visited = new Set(upcoming.map((t) => t.destination.id));
    recommended = (await featuredDestinations()).filter((d) => !visited.has(d.id))
      .sort((a, b) => matches(b, interests) - matches(a, interests)).slice(0, 6)
      .map((d) => ({ ...places.destinationJson(d), favorite: favs.has(d.id), matched: (d.get('tags') || []).filter((t) => interests.includes(t)) }));
  } catch (error) { recommendationsError = error.message; }
  return { trips: upcoming.slice(0, 5), tripCount: mine.length, invitations, unread, recommended, recommendationsError };
});

Parse.Cloud.define('listTrips', async (request) => {
  const user = requireUser(request);
  const [mine, invitations] = await Promise.all([tripsOf(user), invitationsOf(user)]);
  const all = mine.map(({ trip, role }) => trips.tripJson(trip, role));
  return { upcoming: all.filter((t) => t.status !== 'past'), past: all.filter((t) => t.status === 'past').reverse(), invitations };
});

Parse.Cloud.define('createTrip', async (request) => {
  const user = requireUser(request);
  const { params } = request;
  v.tripDates(params.startDate, params.endDate);
  const prefs = await loadPreferences(user);
  const currency = v.currency(params.currency || prefs.get('homeCurrency'));
  const budget = v.amount(params.budget || 0, 'Budget', { allowZero: true });
  const interests = v.interests(params.interests);
  const pace = v.pace(params.pace);
  const notes = v.text(params.notes, 'Notes', { max: 2000, required: false });
  const destination = await places.enrich(await places.loadDestination(params.destinationId));
  const title = v.text(params.title, 'Trip name', { max: 80, required: false }) || `${destination.get('name')} trip`;

  const trip = await create('Trip', {
    owner: user, destination, title, startDate: params.startDate, endDate: params.endDate,
    budget, currency, spent: 0, interests, pace, notes, itineraryVersion: 0,
  });
  try {
    await trips.createTripRole(trip, user);
    trip.setACL(tripAcl(trip.id));
    await trip.save(null, MASTER);
    const email = user.get('email') || user.get('username');
    await create('TripMember', {
      trip, user, invitedEmail: email, role: 'owner', status: 'accepted', inviteCount: 0, uniqueKey: `${trip.id}:${email}`,
    }, tripAcl(trip.id));
  } catch (error) {
    await trips.deleteTripData(trip).catch(() => {});
    throw error;
  }
  return { trip: trips.tripJson(trip, 'owner') };
});

Parse.Cloud.define('updateTrip', async (request) => {
  const { trip } = await requireTrip(request, request.params.tripId, 'owner');
  const { params } = request;
  const oldStart = trip.get('startDate');
  const oldEnd = trip.get('endDate');
  const start = params.startDate || oldStart;
  const end = params.endDate || oldEnd;
  v.tripDates(start, end);
  const changes = { startDate: start, endDate: end };
  if (params.title !== undefined) changes.title = v.text(params.title, 'Trip name', { max: 80 });
  if (params.notes !== undefined) changes.notes = v.text(params.notes, 'Notes', { max: 2000, required: false });
  if (params.interests !== undefined) changes.interests = v.interests(params.interests);
  if (params.pace !== undefined) changes.pace = v.pace(params.pace);
  if (params.budget !== undefined) changes.budget = v.amount(params.budget, 'Budget', { allowZero: true });

  // Same length, new start → move the plan along. Otherwise days outside the new range go away.
  const days = await findAll(query('ItineraryDay').equalTo('trip', trip));
  const sameLength = diffDays(oldStart, oldEnd) === diffDays(start, end);
  const shift = diffDays(oldStart, start);
  const outside = sameLength ? [] : days.filter((d) => d.get('date') < start || d.get('date') > end);
  const lost = outside.length ? await findAll(query('Activity').containedIn('day', outside)) : [];
  if (lost.length && params.confirmRemoveDays !== true) {
    fail(CONFIRM_NEEDED, `The new dates remove ${lost.length} planned ${lost.length === 1 ? 'activity' : 'activities'}.`);
  }

  const oldCurrency = trip.get('currency');
  const currency = params.currency ? v.currency(params.currency) : oldCurrency;
  let expenses = [];
  if (currency !== oldCurrency) {
    changes.currency = currency;
    if (params.budget === undefined) {
      const { rate } = await getRate(oldCurrency, currency);
      changes.budget = money.convertMinor(trip.get('budget') || 0, oldCurrency, currency, rate);
    }
    // Get every rate before writing anything, so an API failure leaves the trip untouched.
    expenses = await findAll(query('Expense').equalTo('trip', trip));
    const rates = {};
    for (const e of expenses) {
      const key = `${e.get('currency')}:${e.get('spentOn')}`;
      rates[key] = rates[key] || await getRate(e.get('currency'), currency, e.get('spentOn'));
      e.set({
        convertedAmount: money.convertMinor(e.get('amount'), e.get('currency'), currency, rates[key].rate),
        tripCurrency: currency, rate: rates[key].rate, rateDate: rates[key].date,
      });
    }
  }

  await trip.save(changes, MASTER);
  if (expenses.length) await Parse.Object.saveAll(expenses, MASTER);
  if (lost.length) await Parse.Object.destroyAll(lost, MASTER);
  if (outside.length) await Parse.Object.destroyAll(outside, MASTER);
  if (sameLength && shift) {
    days.forEach((d) => { const date = addDays(d.get('date'), shift); d.set({ date, uniqueKey: `${trip.id}:${date}`, weather: {} }); });
    if (days.length) await Parse.Object.saveAll(days, MASTER);
  }
  const budget = await trips.refreshBudget(trip);
  return { trip: trips.tripJson(trip, 'owner'), removedActivities: lost.length, budget };
});

Parse.Cloud.define('deleteTrip', async (request) => {
  const { trip } = await requireTrip(request, request.params.tripId, 'owner');
  if (request.params.confirm !== true) invalid('Confirm that you want to delete this trip.');
  await trips.deleteTripData(trip);
  return { deleted: true };
});

/** One call for the trip screen: numbers from every part of the trip. */
Parse.Cloud.define('getTripSummary', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId);
  const json = trips.tripJson(trip, role);
  const count = (className, extra) => { const q = query(className).equalTo('trip', trip); if (extra) extra(q); return q.count(MASTER); };
  const focus = json.status === 'active' ? json.today : json.startDate;
  const [activities, indoor, expenses, packing, packed, members, pending, focusDay, forecast, holidays] = await Promise.all([
    count('Activity'), count('Activity', (q) => q.equalTo('indoor', true)), count('Expense'),
    count('PackingItem'), count('PackingItem', (q) => q.equalTo('completed', true)),
    count('TripMember', (q) => q.equalTo('status', 'accepted')), count('TripMember', (q) => q.equalTo('status', 'pending')),
    query('ItineraryDay').equalTo('trip', trip).equalTo('date', focus).first(MASTER),
    trips.tripForecast(trip),
    getHolidays(json.destination.countryCode, json.startDate, json.endDate).catch(() => ({ days: [], supported: false })),
  ]);
  const focusActivities = focusDay ? await query('Activity').equalTo('day', focusDay).ascending('order').limit(50).find(MASTER) : [];
  return {
    trip: json,
    stats: {
      activities, indoor, expenses, packing, packed, members, pending,
      budgetPercent: json.budget ? Math.round((json.spent / json.budget) * 100) : null,
      perDay: json.budget ? Math.round(json.budget / json.days) : 0,
    },
    focus: { date: focus, activities: focusActivities.map((a) => ({ id: a.id, title: a.get('title'), category: a.get('category'), startTime: a.get('startTime'), duration: a.get('duration') })) },
    weather: { available: forecast.available, days: forecast.days, horizon: forecast.horizon, fetchedAt: forecast.fetchedAt, stale: forecast.stale },
    holidays: holidays.days,
  };
});
