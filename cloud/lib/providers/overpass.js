'use strict';
/** Overpass: points of interest from OpenStreetMap. https://wiki.openstreetmap.org/wiki/Overpass_API */
const { fetchJson, upstreamError } = require('../http');
const { getConfig } = require('../config');

/**
 * Independent public servers. Not overpass-api.de: during development it answered that our queries are
 * permanently banned and asked us to use an own or a commercial server. Do not add it back.
 * The admin setting "Overpass server" puts your own server first.
 */
const SERVERS = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const BUDGET_MS = 16000;
const REST_MS = 3 * 60000;
let restUntil = 0;

function buildQuery({ latitude, longitude }, radiusKm) {
  const a = `(around:${Math.round(radiusKm * 1000)},${latitude.toFixed(4)},${longitude.toFixed(4)})`;
  // "wikidata" keeps notable places and keeps the answer small.
  return `[out:json][timeout:18];(
nwr${a}["tourism"~"^(attraction|museum|gallery|viewpoint|zoo|aquarium|theme_park)$"]["wikidata"]["name"];
nwr${a}["historic"~"^(castle|monument|fort|palace|ruins|archaeological_site|city_gate|tower)$"]["wikidata"]["name"];
nwr${a}["leisure"~"^(park|garden|nature_reserve)$"]["wikidata"]["name"];
nwr${a}["amenity"~"^(marketplace|theatre|arts_centre|place_of_worship|restaurant|cafe)$"]["wikidata"]["name"];
nwr${a}["shop"~"^(mall|department_store)$"]["wikidata"]["name"];
nwr${a}["natural"="beach"]["name"];
);out center tags 600;`;
}

function classify(t) {
  const by = { zoo: 'zoo', aquarium: 'aquarium', theme_park: 'themepark', museum: 'museum', gallery: 'gallery', viewpoint: 'viewpoint' };
  if (by[t.tourism]) return by[t.tourism];
  if (t.natural === 'beach') return 'beach';
  if (t.amenity === 'place_of_worship') return 'religious';
  if (t.amenity === 'theatre' || t.amenity === 'arts_centre') return 'theatre';
  if (t.amenity === 'marketplace') return 'market';
  if (t.amenity === 'restaurant' || t.amenity === 'cafe') return 'food';
  if (t.shop) return 'shopping';
  if (t.leisure) return 'park';
  if (t.historic && t.historic !== 'monument') return 'historic';
  return 'landmark';
}

function parse(json) {
  const places = [];
  for (const e of json.elements) {
    const t = e.tags || {};
    const latitude = e.lat !== undefined ? e.lat : e.center && e.center.lat;
    const longitude = e.lon !== undefined ? e.lon : e.center && e.center.lon;
    if (!t.name || latitude === undefined || t['disused:tourism'] || t.abandoned === 'yes') continue;
    const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
    places.push({
      sourceId: `osm:${e.type}/${e.id}`, name: t['name:en'] || t.name, category: classify(t), latitude, longitude,
      wikidataId: /^Q\d+$/.test(t.wikidata || '') ? t.wikidata : '', wikiTitle: '', summary: '', imageUrl: '',
      // Used until Wikidata tells the real popularity: well documented places first.
      popularity: (t.wikipedia ? 3 : 0) + (t.tourism ? 2 : 0) + (t.website || t['contact:website'] ? 1 : 0) + (t['name:en'] ? 1 : 0) + (t.heritage ? 1 : 0),
      address: street, openingHours: t.opening_hours || '', website: t.website || t['contact:website'] || '',
    });
  }
  return places;
}

async function getPlaces(center, radiusKm) {
  const body = `data=${encodeURIComponent(buildQuery(center, radiusKm))}`;
  const deadline = Date.now() + BUDGET_MS;
  // Every server failed a moment ago: do not make the next traveller wait for that again.
  if (Date.now() < restUntil) throw upstreamError('overpass', 'All servers failed a moment ago');
  let last = null;
  const { overpassUrl } = await getConfig();
  for (const server of [overpassUrl, ...SERVERS].filter(Boolean)) {
    const left = deadline - Date.now();
    if (left < 3000) break;
    try {
      const json = await fetchJson('overpass', server, {
        method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeoutMs: Math.min(left, 10000), retries: 0,
        validate: (j) => {
          if (!Array.isArray(j.elements)) throw new Error('No elements in answer');
          if (j.remark && /error|timed out/i.test(j.remark)) throw new Error(j.remark.slice(0, 150));
          // Some mirrors only hold one country and answer "nothing here" for the rest of the world.
          if (!j.elements.length) throw new Error('No places in answer');
        },
      });
      return parse(json);
    } catch (error) {
      last = error;
      if (error.reason === 'simulated') break;
    }
  }
  if (!last || last.reason !== 'simulated') restUntil = Date.now() + REST_MS;
  throw last || upstreamError('overpass', 'time budget used');
}
module.exports = { getPlaces, classify, parse, buildQuery };
