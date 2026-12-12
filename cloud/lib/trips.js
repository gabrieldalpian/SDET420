'use strict';
/** Trip helpers shared by functions and jobs. */
const { MASTER, query, tripAcl, tripRoleName, createUnique, findAll } = require('./db');
const { getConfig } = require('./config');
const { diffDays, todayIn } = require('./dates');
const money = require('./money');
const { getRate } = require('./providers/frankfurter');
const { getForecast } = require('./providers/openMeteo');
const { destinationJson, centerOf } = require('./places');
const { notify } = require('./push');

const CHILDREN = ['Activity', 'ItineraryDay', 'Expense', 'PackingItem', 'TripMember', 'Notification'];

function tripJson(trip, role) {
  const destination = trip.get('destination');
  const start = trip.get('startDate');
  const end = trip.get('endDate');
  const today = todayIn(destination.get('timezone'));
  return {
    id: trip.id, title: trip.get('title'), startDate: start, endDate: end, days: diffDays(start, end) + 1,
    status: today < start ? 'upcoming' : today > end ? 'past' : 'active', daysUntil: diffDays(today, start), today,
    budget: trip.get('budget') || 0, spent: trip.get('spent') || 0, currency: trip.get('currency'),
    interests: trip.get('interests') || [], pace: trip.get('pace') || 'balanced', notes: trip.get('notes') || '',
    itineraryVersion: trip.get('itineraryVersion') || 0, role,
    destination: destinationJson(destination),
  };
}

/** Private role that can read everything in the trip. */
async function createTripRole(trip, owner) {
  const role = new Parse.Role(tripRoleName(trip.id), new Parse.ACL());
  role.getUsers().add(owner);
  await role.save(null, MASTER);
}
async function setRoleMember(tripId, user, allowed) {
  const role = await query(Parse.Role).equalTo('name', tripRoleName(tripId)).first(MASTER);
  if (!role) return;
  if (allowed) role.getUsers().add(user);
  else role.getUsers().remove(user);
  await role.save(null, MASTER);
}

/** Ids of everyone with access: owner and accepted members. */
async function memberIds(trip) {
  const rows = await query('TripMember').equalTo('trip', trip).equalTo('status', 'accepted').exists('user').limit(100).find(MASTER);
  return [...new Set([trip.get('owner').id, ...rows.map((m) => m.get('user').id)])];
}
async function notifyMembers(trip, makeMessage) {
  const results = [];
  for (const userId of await memberIds(trip)) {
    results.push(await notify({ userId, tripId: trip.id, ...makeMessage(userId) }));
  }
  return results;
}

function getDay(trip, date) {
  return createUnique('ItineraryDay', 'uniqueKey', `${trip.id}:${date}`, { trip, date }, tripAcl(trip.id)).then((r) => r.row);
}

/** Forecast limited to the trip days. Missing days are beyond the horizon. Never throws. */
async function tripForecast(trip) {
  try {
    const forecast = await getForecast(centerOf(trip.get('destination')));
    const days = forecast.days.filter((d) => d.date >= trip.get('startDate') && d.date <= trip.get('endDate'));
    return { ...forecast, days, horizon: forecast.days.length ? forecast.days[forecast.days.length - 1].date : null, available: true };
  } catch (error) {
    return { days: [], horizon: null, available: false, error: error.message, fetchedAt: null, stale: false };
  }
}

/** Recalculate totals from the rows, save them on the trip, warn at the threshold. */
async function refreshBudget(trip) {
  const config = await getConfig();
  const rows = await findAll(query('Expense').equalTo('trip', trip));
  const currency = trip.get('currency');
  const budget = trip.get('budget') || 0;
  const byCategory = {};
  const byPerson = {};
  const byDay = {};
  let spent = 0;
  for (const e of rows) {
    const value = e.get('convertedAmount');
    spent += value;
    byCategory[e.get('category')] = (byCategory[e.get('category')] || 0) + value;
    byPerson[e.get('creator').id] = (byPerson[e.get('creator').id] || 0) + value;
    byDay[e.get('spentOn')] = (byDay[e.get('spentOn')] || 0) + value;
  }
  if (trip.get('spent') !== spent) await trip.save({ spent }, MASTER);

  let warning = null;
  if (money.reached(spent, budget, config.budgetWarningPercent)) {
    const percent = Math.round((spent / budget) * 100);
    warning = { percent, over: spent > budget };
    const left = budget - spent;
    const sent = await notifyMembers(trip, (userId) => ({
      type: 'budget_warning', title: spent > budget ? 'Over budget' : `${percent}% of budget used`,
      message: spent > budget
        ? `${trip.get('title')} is ${money.format(-left, currency)} over its ${money.format(budget, currency)} budget.`
        : `${trip.get('title')} has ${money.format(left, currency)} left of ${money.format(budget, currency)}.`,
      route: `/trip/${trip.id}/budget`,
      dedupeKey: `budget:${trip.id}:${currency}${budget}:${userId}`,
    }));
    warning.justSent = sent.some((r) => r.created);
  }
  return { currency, budget, spent, remaining: budget - spent, count: rows.length, byCategory, byPerson, byDay, warning, warningPercent: config.budgetWarningPercent };
}

/** Amount of an expense in the trip currency, with the rate of the day it was spent. */
async function convertForTrip(trip, amount, currency, day) {
  const tripCurrency = trip.get('currency');
  const { rate, date } = await getRate(currency, tripCurrency, day);
  return { convertedAmount: money.convertMinor(amount, currency, tripCurrency, rate), tripCurrency, rate, rateDate: date };
}

async function deleteTripData(trip) {
  for (const className of CHILDREN) {
    const rows = await findAll(query(className).equalTo('trip', trip));
    for (let i = 0; i < rows.length; i += 50) await Parse.Object.destroyAll(rows.slice(i, i + 50), MASTER);
  }
  const role = await query(Parse.Role).equalTo('name', tripRoleName(trip.id)).first(MASTER);
  if (role) await role.destroy(MASTER);
  await trip.destroy(MASTER);
}

module.exports = {
  tripJson, createTripRole, setRoleMember, memberIds, notifyMembers, getDay, tripForecast, refreshBudget,
  convertForTrip, deleteTripData,
};
