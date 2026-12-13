'use strict';
/** Destinations and attractions: load from APIs, store in Parse, turn rows into JSON. */
const { MASTER, query, createUnique, publicAcl, findAll, iso } = require('./db');
const { getConfig } = require('./config');
const { CATEGORIES } = require('./constants');
const { notFound } = require('./errors');
const { requireId } = require('./auth');
const geo = require('./geo');
const meteo = require('./providers/openMeteo');
const wiki = require('./providers/mediawiki');
const overpass = require('./providers/overpass');

const INFO_DAYS = 14;
const older = (date, days) => !date || Date.now() - date.getTime() > days * 86400000;

function destinationJson(d) {
  return {
    id: d.id, name: d.get('name'), country: d.get('country'), countryCode: d.get('countryCode'), region: d.get('region') || '',
    latitude: d.get('latitude'), longitude: d.get('longitude'), timezone: d.get('timezone') || 'UTC',
    population: d.get('population') || 0, summary: d.get('summary') || '', imageUrl: d.get('imageUrl') || '',
    wikiUrl: d.get('wikiUrl') || '', tags: d.get('tags') || [], infoFetchedAt: iso(d.get('infoFetchedAt')),
  };
}
function attractionJson(a, center) {
  const point = { latitude: a.get('latitude'), longitude: a.get('longitude') };
  return {
    id: a.id, destinationId: a.get('destination').id, name: a.get('name'), category: a.get('category'), ...point,
    indoor: !!a.get('indoor'), interests: a.get('interests') || [], popularity: a.get('popularity') || 0,
    summary: a.get('summary') || '', imageUrl: a.get('imageUrl') || '', address: a.get('address') || '',
    openingHours: a.get('openingHours') || '', website: a.get('website') || '', wikidataId: a.get('wikidataId') || '',
    minutes: (CATEGORIES[a.get('category')] || CATEGORIES.other).minutes,
    distanceKm: center ? Math.round(geo.km(center, point) * 10) / 10 : null,
  };
}
const centerOf = (d) => ({ latitude: d.get('latitude'), longitude: d.get('longitude') });

/** Create or update a Destination from a geocoding result. */
async function saveCity(city, tags) {
  const attrs = {
    name: city.name, country: city.country, countryCode: city.countryCode, region: city.region,
    latitude: city.latitude, longitude: city.longitude, timezone: city.timezone, population: city.population,
    ...(tags ? { tags } : {}),
  };
  const { row, created } = await createUnique('Destination', 'sourceId', city.sourceId, attrs, publicAcl());
  if (!created && tags && String(row.get('tags')) !== String(tags)) await row.save({ tags }, MASTER);
  return row;
}

/** Add Wikipedia text and photo. The page still works without them, so a failure is not fatal. */
async function enrich(destination) {
  if (!older(destination.get('infoFetchedAt'), INFO_DAYS)) return destination;
  try {
    const { data } = await wiki.getCityArticle({
      sourceId: destination.get('sourceId'), name: destination.get('name'), region: destination.get('region'),
      country: destination.get('country'), ...centerOf(destination),
    });
    await destination.save({
      summary: data ? data.summary : '', imageUrl: data ? data.imageUrl : '', wikiUrl: data ? data.url : '', infoFetchedAt: new Date(),
    }, MASTER);
  } catch (_) { /* logged in ApiLog; tried again on the next visit */ }
  return destination;
}

/** Accepts a Destination objectId or a geocoding sourceId (number as text). */
async function loadDestination(id) {
  requireId(String(id).padStart(8, '0'), 'destination');
  const key = String(id);
  if (/^\d+$/.test(key)) {
    const known = await query('Destination').equalTo('sourceId', key).first(MASTER);
    if (known) return known;
    return saveCity(await meteo.getCityById(key));
  }
  const row = await query('Destination').equalTo('objectId', key).first(MASTER);
  if (!row) notFound('Destination not found.');
  return row;
}

/** Wikipedia text and photos for many cities with one request. */
async function enrichMany(rows) {
  const todo = rows.filter((d) => older(d.get('infoFetchedAt'), INFO_DAYS)).slice(0, 20);
  if (!todo.length) return;
  try {
    const articles = await wiki.getCityArticles(todo.map((d) => ({ sourceId: d.get('sourceId'), name: d.get('name'), ...centerOf(d) })));
    const found = todo.filter((d) => articles[d.get('sourceId')]);
    found.forEach((d) => { const a = articles[d.get('sourceId')]; d.set({ summary: a.summary, imageUrl: a.imageUrl, wikiUrl: a.url, infoFetchedAt: new Date() }); });
    if (found.length) await Parse.Object.saveAll(found, MASTER);
    // Names that do not match an article title directly (New York) are looked up one by one, a few at a time.
    for (const d of todo.filter((x) => !found.includes(x)).slice(0, 2)) await enrich(d);
  } catch (_) { /* logged in ApiLog; tried again on the next visit */ }
}

/**
 * Add popularity, English names, photos and descriptions: 5 requests at most.
 * Each step is optional. Returns { best, complete }.
 */
async function decorate(places) {
  let complete = true;
  const optional = async (fn) => { try { return await fn(); } catch (_) { complete = false; return {}; } };
  const ranked = places.slice().sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 150);
  const ids = [...new Set(ranked.map((p) => p.wikidataId).filter(Boolean))];
  const popularity = ids.length ? await optional(() => wiki.getPopularity(ids)) : {};
  ranked.forEach((p) => { p.popularity = popularity[p.wikidataId] || p.popularity || 0; });
  ranked.sort((a, b) => b.popularity - a.popularity);
  // One row per Wikidata item and per name: OSM often maps a building and its entrance separately.
  const seen = new Set();
  const best = ranked.filter((p) => {
    const keys = [p.wikidataId, p.name.toLowerCase()].filter(Boolean);
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });
  const missing = best.filter((p) => p.wikidataId && !p.wikiTitle).slice(0, 50);
  if (missing.length) {
    const entities = await optional(() => wiki.getEntities(missing.map((p) => p.wikidataId)));
    for (const p of missing) {
      const e = entities[p.wikidataId] || {};
      p.wikiTitle = e.title || '';
      if (e.label) p.name = e.label;
    }
  }
  const bare = best.filter((p) => p.wikiTitle && !p.imageUrl).slice(0, 50);
  if (bare.length) {
    const cards = await optional(() => wiki.getCards([...new Set(bare.map((p) => p.wikiTitle))]));
    for (const p of bare) {
      const card = cards[p.wikiTitle];
      if (card) { p.imageUrl = card.imageUrl; p.summary = p.summary || card.description; }
    }
  }
  return { best, complete };
}

/** How long a set of sights stays fresh. Fallback and half-finished data are replaced sooner. */
const FRESH_DAYS = { overpass: 30, wikipedia: 1, 'overpass-partial': 1 / 48, 'wikipedia-partial': 1 / 48 };

/**
 * Attractions of a destination, refreshed when old. Overpass first, Wikipedia GeoSearch when it is down.
 * Returns { rows, source, fetchedAt, stale }.
 */
async function loadAttractions(destination, { refresh = false } = {}) {
  const existing = () => query('Attraction').equalTo('destination', destination).notEqualTo('hidden', true).descending('popularity').limit(200).find(MASTER);
  const stored = destination.get('attractionsSource') || '';
  const source = stored.split('-')[0];
  if (!refresh && !older(destination.get('attractionsFetchedAt'), FRESH_DAYS[stored] || 0)) {
    return { rows: await existing(), source, fetchedAt: iso(destination.get('attractionsFetchedAt')), stale: false };
  }
  const config = await getConfig();
  let places;
  let complete;
  let used = 'overpass';
  try {
    try {
      places = await overpass.getPlaces(centerOf(destination), config.attractionRadiusKm);
    } catch (_) {
      used = 'wikipedia';
      places = await wiki.getNearbyArticles(centerOf(destination), config.attractionRadiusKm);
    }
    ({ best: places, complete } = await decorate(places));
  } catch (error) {
    const rows = await existing();
    if (rows.length) return { rows, source, fetchedAt: iso(destination.get('attractionsFetchedAt')), stale: true };
    throw error;
  }
  // Update rows in place: trips and favourites point at them.
  const known = new Map();
  const knownItem = new Map();
  for (const row of await findAll(query('Attraction').equalTo('destination', destination))) {
    known.set(row.get('sourceId'), row);
    if (row.get('wikidataId')) knownItem.set(row.get('wikidataId'), row);
  }
  const rows = places.map((p) => {
    const row = known.get(p.sourceId) || knownItem.get(p.wikidataId) || new Parse.Object('Attraction');
    const kind = CATEGORIES[p.category];
    row.set({
      ...p, destination, hidden: false, indoor: kind.indoor, interests: kind.interests,
      address: p.address || row.get('address') || '', openingHours: p.openingHours || row.get('openingHours') || '',
      website: p.website || row.get('website') || '', summary: p.summary || row.get('summary') || '',
      imageUrl: p.imageUrl || row.get('imageUrl') || '', wikiTitle: p.wikiTitle || row.get('wikiTitle') || '',
    });
    if (!row.id) row.setACL(publicAcl());
    return row;
  });
  const unique = [...new Set(rows)];
  // Sights the source no longer lists (closed, or sorted out by better rules) leave the lists but stay in saved trips.
  const gone = complete ? [...new Set([...known.values(), ...knownItem.values()])].filter((row) => !unique.includes(row) && !row.get('hidden')) : [];
  gone.forEach((row) => row.set('hidden', true));
  if (gone.length) await Parse.Object.saveAll(gone, MASTER);
  for (let i = 0; i < unique.length; i += 50) await Parse.Object.saveAll(unique.slice(i, i + 50), MASTER);
  const now = new Date();
  await destination.save({ attractionsFetchedAt: now, attractionsSource: complete ? used : `${used}-partial` }, MASTER);
  return { rows: unique, source: used, fetchedAt: now.toISOString(), stale: false };
}

module.exports = { destinationJson, attractionJson, centerOf, saveCity, enrich, enrichMany, loadDestination, loadAttractions };
