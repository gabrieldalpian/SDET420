'use strict';
/** Packing checklist. */
const { MASTER, query, createUnique, tripAcl, findAll } = require('../lib/db');
const { requireTrip, requireId } = require('../lib/auth');
const { invalid, notFound } = require('../lib/errors');
const packing = require('../lib/packing');
const meteo = require('../lib/providers/openMeteo');
const trips = require('../lib/trips');
const v = require('../lib/validate');

const CATEGORY_ORDER = ['Documents', 'Electronics', 'Weather', 'Clothes', 'Toiletries', 'Activities', 'Extras', 'My items'];
const itemJson = (i) => ({ id: i.id, label: i.get('label'), category: i.get('category'), quantity: i.get('quantity') || 1, completed: !!i.get('completed'), source: i.get('source') });
async function readList(trip, role) {
  const rows = await findAll(query('PackingItem').equalTo('trip', trip));
  const items = rows.map(itemJson).sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.label.localeCompare(b.label));
  return { trip: trips.tripJson(trip, role), items, completed: items.filter((i) => i.completed).length };
}

Parse.Cloud.define('listPacking', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId);
  return readList(trip, role);
});

Parse.Cloud.define('generatePackingList', async (request) => {
  const { trip, role, user } = await requireTrip(request, request.params.tripId, 'editor');
  const forecast = await trips.tripForecast(trip);
  const json = trips.tripJson(trip, role);
  // Abroad unless the traveller's home city is in the destination country.
  let abroad = true;
  const home = user.get('homeCity');
  if (home) {
    try {
      const [city] = (await meteo.searchCities(home.split(',')[0])).data;
      abroad = !city || city.countryCode !== json.destination.countryCode;
    } catch (_) { /* unknown home: suggest the passport */ }
  }
  const wanted = packing.suggest({ nights: json.days - 1, abroad, interests: json.interests, forecast: forecast.days });
  const existing = await findAll(query('PackingItem').equalTo('trip', trip));
  const have = new Set(existing.map((i) => packing.key(i.get('label'))));
  const keep = new Set(wanted.map((w) => packing.key(w.label)));
  const outdated = existing.filter((i) => i.get('source') === 'suggested' && !i.get('completed') && !keep.has(packing.key(i.get('label'))));
  if (outdated.length) await Parse.Object.destroyAll(outdated, MASTER);
  const added = wanted.filter((w) => !have.has(packing.key(w.label)));
  await Promise.all(added.map((w) => createUnique('PackingItem', 'uniqueKey', `${trip.id}:${packing.key(w.label)}`, {
    trip, label: w.label, category: w.category, quantity: w.quantity, completed: false, source: 'suggested',
  }, tripAcl(trip.id))));
  return { ...(await readList(trip, role)), added: added.length, removed: outdated.length, usedForecast: forecast.days.length > 0 };
});

Parse.Cloud.define('savePackingItem', async (request) => {
  const { trip, role } = await requireTrip(request, request.params.tripId, 'editor');
  const { itemId, label, completed, quantity } = request.params;
  if (completed !== undefined && typeof completed !== 'boolean') invalid('Completed must be yes or no.');
  if (quantity !== undefined && (!Number.isInteger(quantity) || quantity < 1 || quantity > 99)) invalid('Quantity must be between 1 and 99.');
  if (itemId) {
    const row = await query('PackingItem').equalTo('objectId', requireId(itemId, 'item')).equalTo('trip', trip).first(MASTER);
    if (!row) notFound('Item not found.');
    if (completed !== undefined) row.set('completed', completed);
    if (quantity !== undefined) row.set('quantity', quantity);
    await row.save(null, MASTER);
    return { item: itemJson(row) };
  }
  const clean = v.text(label, 'Item', { max: 60 });
  const { row, created } = await createUnique('PackingItem', 'uniqueKey', `${trip.id}:${packing.key(clean)}`, {
    trip, label: clean, category: 'My items', quantity: quantity || 1, completed: false, source: 'manual',
  }, tripAcl(trip.id));
  if (!created) invalid(`${row.get('label')} is already on the list.`);
  return { item: itemJson(row), role };
});

Parse.Cloud.define('deletePackingItem', async (request) => {
  const { trip } = await requireTrip(request, request.params.tripId, 'editor');
  const row = await query('PackingItem').equalTo('objectId', requireId(request.params.itemId, 'item')).equalTo('trip', trip).first(MASTER);
  if (!row) notFound('Item not found.');
  await row.destroy(MASTER);
  return { deleted: true };
});
