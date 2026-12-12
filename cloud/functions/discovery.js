'use strict';
/** Home, explore, search, destinations, attractions, favourites. */
const { MASTER, query, userAcl, createUnique } = require('../lib/db');
const { requireUser, requireId } = require('../lib/auth');
const { getConfig } = require('../lib/config');
const { mapLimit } = require('../lib/http');
const { invalid, notFound } = require('../lib/errors');
const { INTERESTS } = require('../lib/constants');
const { scoreAttraction } = require('../lib/planner');
const { addDays, todayIn } = require('../lib/dates');
const meteo = require('../lib/providers/openMeteo');
const wiki = require('../lib/providers/mediawiki');
const { getHolidays } = require('../lib/providers/nager');
const places = require('../lib/places');
const { loadPreferences } = require('./profile');
const v = require('../lib/validate');

async function favoriteIds(user) {
  const rows = await query('Favorite').equalTo('user', user).limit(1000).find(MASTER);
  const ids = new Set();
  rows.forEach((f) => ids.add((f.get('destination') || f.get('attraction')).id));
  return ids;
}

/** Cities chosen in the admin settings, resolved through the geocoding and Wikipedia APIs. */
async function featuredDestinations() {
  const { featured } = await getConfig();
  const known = await query('Destination').exists('tags').limit(200).find(MASTER);
  const find = (f) => known.find((d) => d.get('countryCode') === f.countryCode && (d.get('tags') || []).length
    && d.get('name').toLowerCase() === f.name.toLowerCase());
  let failed = null;
  const rows = await mapLimit(featured, 4, async (f) => {
    const row = find(f);
    if (row) {
      if (String(row.get('tags')) !== String(f.tags)) await row.save({ tags: f.tags }, MASTER);
      return row;
    }
    try {
      const { data } = await meteo.searchCities(f.name, f.countryCode);
      if (!data.length) return null;
      const city = data.find((c) => c.name.toLowerCase() === f.name.toLowerCase()) || data[0];
      // Keep the configured spelling so the next lookup finds this row.
      return await places.saveCity({ ...city, name: f.name }, f.tags);
    } catch (error) {
      failed = error;
      return null;
    }
  });
  const list = rows.filter(Boolean);
  if (!list.length && failed) throw failed;
  await places.enrichMany(list);
  return list;
}
const matches = (d, interests) => (d.get('tags') || []).filter((t) => interests.includes(t)).length;

Parse.Cloud.define('exploreDestinations', async (request) => {
  const user = requireUser(request);
  const { interest } = request.params;
  if (interest) v.oneOf(interest, INTERESTS, 'interest');
  const [rows, favs, prefs] = await Promise.all([featuredDestinations(), favoriteIds(user), loadPreferences(user)]);
  const mine = prefs.get('interests') || [];
  const list = rows.filter((d) => !interest || (d.get('tags') || []).includes(interest));
  list.sort((a, b) => matches(b, mine) - matches(a, mine));
  return { destinations: list.map((d) => ({ ...places.destinationJson(d), favorite: favs.has(d.id), matched: (d.get('tags') || []).filter((t) => mine.includes(t)) })) };
});

Parse.Cloud.define('searchDestinations', async (request) => {
  requireUser(request);
  const term = v.text(request.params.query, 'Search text', { max: 60 });
  const filter = request.params.filter || 'all';
  v.oneOf(filter, ['all', 'capitals', 'large'], 'filter');
  if (term.length < 2) return { results: [], countries: [] };
  const { data, fetchedAt, stale } = await meteo.searchCities(term);
  const results = data
    .filter((c) => filter === 'all' || (filter === 'capitals' ? c.featureCode === 'PPLC' : c.population >= 500000))
    .map(({ featureCode, ...c }) => ({ ...c, capital: featureCode === 'PPLC' }));
  return { results, fetchedAt, stale, source: 'Open-Meteo Geocoding / GeoNames' };
});

Parse.Cloud.define('getDestination', async (request) => {
  const user = requireUser(request);
  const row = await places.enrich(await places.loadDestination(request.params.destinationId));
  const today = todayIn(row.get('timezone'));
  const [weather, holidays, favs] = await Promise.all([
    meteo.getForecast(places.centerOf(row)).then((f) => ({ current: f.current, today: f.days[0] || null, fetchedAt: f.fetchedAt, stale: f.stale })).catch((e) => ({ error: e.message })),
    getHolidays(row.get('countryCode'), today, addDays(today, 120)).catch((e) => ({ error: e.message, days: [] })),
    favoriteIds(user),
  ]);
  return { destination: places.destinationJson(row), favorite: favs.has(row.id), weather, holidays };
});

/** Attractions ranked for this traveller. Filters: category, indoor, text. */
Parse.Cloud.define('recommendAttractions', async (request) => {
  const user = requireUser(request);
  const { category, indoor, text, refresh } = request.params;
  const destination = await places.loadDestination(request.params.destinationId);
  const [loaded, favs, prefs] = await Promise.all([
    places.loadAttractions(destination, { refresh: refresh === true }), favoriteIds(user), loadPreferences(user),
  ]);
  const interests = request.params.interests ? v.interests(request.params.interests) : prefs.get('interests') || [];
  const center = places.centerOf(destination);
  const all = loaded.rows.map((a) => places.attractionJson(a, center));
  const counts = {};
  all.forEach((a) => { counts[a.category] = (counts[a.category] || 0) + 1; });
  const term = typeof text === 'string' ? text.trim().toLowerCase() : '';
  const attractions = all
    .filter((a) => (!category || a.category === category) && (indoor === undefined || a.indoor === indoor)
      && (!term || a.name.toLowerCase().includes(term)))
    .map((a) => ({ ...a, score: Math.round(scoreAttraction(a, interests, center) * 10) / 10, matched: a.interests.filter((i) => interests.includes(i)), favorite: favs.has(a.id) }))
    .sort((a, b) => b.score - a.score);
  return { destination: places.destinationJson(destination), attractions, counts, total: all.length, fetchedAt: loaded.fetchedAt, stale: loaded.stale, source: loaded.source };
});

Parse.Cloud.define('getAttraction', async (request) => {
  const user = requireUser(request);
  const id = requireId(request.params.attractionId, 'attraction');
  const row = await query('Attraction').include('destination').equalTo('objectId', id).first(MASTER);
  if (!row) notFound('Attraction not found.');
  let article = null;
  let articleError = null;
  if (row.get('wikiTitle')) {
    try {
      const res = await wiki.getArticle(row.get('wikiTitle'));
      article = res.data && { ...res.data, fetchedAt: res.fetchedAt, stale: res.stale };
    } catch (error) { articleError = error.message; }
  }
  const favs = await favoriteIds(user);
  const destination = row.get('destination');
  return {
    attraction: places.attractionJson(row, places.centerOf(destination)), article, articleError, favorite: favs.has(row.id),
    destination: places.destinationJson(destination),
    osmUrl: row.get('sourceId').startsWith('osm:') ? `https://www.openstreetmap.org/${row.get('sourceId').slice(4)}` : null,
  };
});

Parse.Cloud.define('toggleFavorite', async (request) => {
  const user = requireUser(request);
  const { destinationId, attractionId } = request.params;
  if (!destinationId === !attractionId) invalid('Choose a city or a sight to save.');
  let target;
  if (destinationId) target = await places.loadDestination(destinationId);
  else {
    target = await query('Attraction').equalTo('objectId', requireId(attractionId, 'attraction')).first(MASTER);
    if (!target) notFound('Attraction not found.');
  }
  const kind = destinationId ? 'destination' : 'attraction';
  const uniqueKey = `${user.id}:${kind}:${target.id}`;
  const existing = await query('Favorite').equalTo('uniqueKey', uniqueKey).find(MASTER);
  const wanted = request.params.favorite === undefined ? !existing.length : !!request.params.favorite;
  if (wanted) await createUnique('Favorite', 'uniqueKey', uniqueKey, { user, [kind]: target }, userAcl(user));
  else if (existing.length) await Parse.Object.destroyAll(existing, MASTER);
  return { favorite: wanted, id: target.id };
});

Parse.Cloud.define('listFavorites', async (request) => {
  const user = requireUser(request);
  const rows = await query('Favorite').equalTo('user', user).include(['destination', 'attraction', 'attraction.destination'])
    .descending('createdAt').limit(500).find(MASTER);
  return {
    destinations: rows.filter((f) => f.get('destination')).map((f) => ({ ...places.destinationJson(f.get('destination')), favorite: true })),
    attractions: rows.filter((f) => f.get('attraction')).map((f) => ({
      ...places.attractionJson(f.get('attraction')), favorite: true, city: f.get('attraction').get('destination').get('name'),
    })),
  };
});

module.exports = { featuredDestinations, matches, favoriteIds };
