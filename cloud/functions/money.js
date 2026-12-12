'use strict';
/** Currency conversion, expenses and budget. */
const { MASTER, query, create, tripAcl, findAll } = require('../lib/db');
const { requireUser, requireTrip, requireId } = require('../lib/auth');
const { forbidden, notFound } = require('../lib/errors');
const { EXPENSE_CATEGORIES } = require('../lib/constants');
const money = require('../lib/money');
const { getCurrencies, getRate } = require('../lib/providers/frankfurter');
const trips = require('../lib/trips');
const v = require('../lib/validate');

const SOURCE = 'Frankfurter.dev reference rates';

Parse.Cloud.define('getCurrencies', async (request) => {
  requireUser(request);
  const { data, fetchedAt, stale } = await getCurrencies();
  return { currencies: data.map((c) => ({ ...c, decimals: money.decimals(c.code) })), fetchedAt, stale, source: SOURCE };
});

Parse.Cloud.define('convertCurrency', async (request) => {
  requireUser(request);
  const { amount, from, to, date } = request.params;
  v.currency(from, 'currency to convert from');
  v.currency(to, 'currency to convert to');
  v.amount(amount, 'Amount', { allowZero: true });
  if (date) v.day(date, 'Date');
  const r = await getRate(from, to, date);
  return { amount, from, to, converted: money.convertMinor(amount, from, to, r.rate), rate: r.rate, rateDate: r.date, fetchedAt: r.fetchedAt, stale: r.stale, source: SOURCE };
});

function expenseJson(e, names) {
  const creator = e.get('creator');
  return {
    id: e.id, title: e.get('title'), amount: e.get('amount'), currency: e.get('currency'), category: e.get('category'),
    convertedAmount: e.get('convertedAmount'), tripCurrency: e.get('tripCurrency'), rate: e.get('rate'), rateDate: e.get('rateDate'),
    spentOn: e.get('spentOn'), creatorId: creator.id, creatorName: names.get(creator.id) || 'Former member',
  };
}
async function memberNames(trip) {
  const ids = [...new Set([...(await trips.memberIds(trip)), ...(await findAll(query('Expense').equalTo('trip', trip))).map((e) => e.get('creator').id)])];
  const users = await query(Parse.User).containedIn('objectId', ids).limit(200).find(MASTER);
  return new Map(users.map((u) => [u.id, u.get('displayName') || 'Traveller']));
}
async function budgetJson(trip) {
  const [budget, names] = [await trips.refreshBudget(trip), await memberNames(trip)];
  return { ...budget, byPerson: Object.entries(budget.byPerson).map(([id, value]) => ({ id, name: names.get(id) || 'Former member', value })) };
}

async function loadExpense(access, expenseId) {
  const row = await query('Expense').equalTo('objectId', requireId(expenseId, 'expense')).equalTo('trip', access.trip).first(MASTER);
  if (!row) notFound('Expense not found.');
  if (access.role !== 'owner' && row.get('creator').id !== access.user.id) forbidden('You can only change expenses you added.');
  return row;
}

Parse.Cloud.define('saveExpense', async (request) => {
  const access = await requireTrip(request, request.params.tripId, 'editor');
  const { trip, user } = access;
  const { params } = request;
  const row = params.expenseId ? await loadExpense(access, params.expenseId) : null;
  const attrs = {
    title: v.text(params.title, 'Description', { max: 100 }),
    amount: v.amount(params.amount, 'Amount'),
    currency: v.currency(params.currency),
    category: v.oneOf(params.category, EXPENSE_CATEGORIES, 'category'),
    spentOn: v.day(params.spentOn, 'Date'),
  };
  // Keep the stored rate when nothing that affects it changed.
  const sameRate = row && row.get('currency') === attrs.currency && row.get('spentOn') === attrs.spentOn && row.get('tripCurrency') === trip.get('currency');
  Object.assign(attrs, sameRate
    ? { convertedAmount: money.convertMinor(attrs.amount, attrs.currency, trip.get('currency'), row.get('rate')) }
    : await trips.convertForTrip(trip, attrs.amount, attrs.currency, attrs.spentOn));
  const saved = row ? await row.save(attrs, MASTER) : await create('Expense', { trip, creator: user, ...attrs }, tripAcl(trip.id));
  const budget = await budgetJson(trip);
  return { expense: expenseJson(saved, new Map([[saved.get('creator').id, user.get('displayName') || 'You']])), budget };
});

Parse.Cloud.define('deleteExpense', async (request) => {
  const access = await requireTrip(request, request.params.tripId, 'editor');
  const row = await loadExpense(access, request.params.expenseId);
  await row.destroy(MASTER);
  return { deleted: true, budget: await budgetJson(access.trip) };
});

Parse.Cloud.define('listExpenses', async (request) => {
  const { trip, role, user } = await requireTrip(request, request.params.tripId);
  const { category, creatorId } = request.params;
  if (category) v.oneOf(category, EXPENSE_CATEGORIES, 'category');
  const names = await memberNames(trip);
  const rows = (await findAll(query('Expense').equalTo('trip', trip)))
    .filter((e) => (!category || e.get('category') === category) && (!creatorId || e.get('creator').id === creatorId))
    .sort((a, b) => b.get('spentOn').localeCompare(a.get('spentOn')) || b.createdAt - a.createdAt);
  return {
    trip: trips.tripJson(trip, role), people: [...names].map(([id, name]) => ({ id, name })),
    expenses: rows.map((e) => ({ ...expenseJson(e, names), canEdit: role === 'owner' || (role === 'editor' && e.get('creator').id === user.id) })),
    total: rows.reduce((s, e) => s + e.get('convertedAmount'), 0),
  };
});

Parse.Cloud.define('calculateTripBudget', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId);
  const budget = await budgetJson(trip);
  return { trip: trips.tripJson(trip, role), budget };
});
