'use strict';
/**
 * MediaWiki: Wikipedia articles and Wikidata items. https://www.mediawiki.org/wiki/API:Main_page
 *
 * Wikimedia allows 10 requests a minute without contact details in the User-Agent and 200 with them,
 * shared by all its sites. So: batch, keep our own count, and stop before the server says 429.
 * Set "API contact URL" in the admin settings to get the higher limit.
 */
const { fetchJson, cached, upstreamError } = require('../http');
const { getConfig } = require('../config');
const { km } = require('../geo');

const WIKI = 'https://en.wikipedia.org/w/api.php';
const DATA = 'https://www.wikidata.org/w/api.php';
const DAY = 86400;

const recent = [];
let blockedUntil = 0;
async function call(base, params) {
  const { apiContact } = await getConfig();
  const now = Date.now();
  while (recent.length && recent[0] < now - 60000) recent.shift();
  if (now < blockedUntil || recent.length >= (apiContact ? 150 : 9)) throw upstreamError('mediawiki', 'Own rate limit reached');
  recent.push(now);
  const search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...params });
  try {
    return await fetchJson('mediawiki', `${base}?${search}`, {
      retries: 0, ...(apiContact ? { headers: { 'User-Agent': `TripSmart/1.0 (${apiContact})` } } : {}),
      validate: (j) => { if (j.error) throw new Error(j.error.info || 'MediaWiki error'); },
    });
  } catch (error) {
    if (error.reason === 'HTTP 429') blockedUntil = Date.now() + 60000;
    throw error;
  }
}
const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
const point = (p) => (p.coordinates && p.coordinates[0] ? { latitude: p.coordinates[0].lat, longitude: p.coordinates[0].lon } : null);
/** First sentences only, without the "( LIZ-bən; ...)" pronunciation block. */
function tidy(extract, max = 900) {
  let s = (extract || '').replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*[ˈəɪːɐʃʁ][^()]*(?:\([^()]*\)[^()]*)*\)/g, '').replace(/\n+/g, '\n\n').trim();
  if (s.length > max) { const cut = s.lastIndexOf('. ', max); s = s.slice(0, cut > 200 ? cut + 1 : max).trim(); }
  return s;
}
const toArticle = (p) => ({
  title: p.title, description: p.description || '', summary: tidy(p.extract),
  imageUrl: p.thumbnail ? p.thumbnail.source : '', url: p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title)}`,
});
const ARTICLE = {
  prop: 'extracts|pageimages|description|coordinates|info', exintro: '1', explaintext: '1', exlimit: 'max',
  piprop: 'thumbnail', pithumbsize: '960', inprop: 'url', redirects: '1',
};

const nearCity = (pages, city) => (pages || []).filter((p) => !p.missing && point(p) && km(point(p), city) < 60);

/** Article about a city. Coordinates decide between namesakes (Lisbon, Portugal / Lisbon, Ohio). */
function getCityArticle(city) {
  return cached('mediawiki', `wiki:city:${city.sourceId}`, 14 * DAY, async () => {
    const titles = [city.name, city.region && `${city.name}, ${city.region}`, `${city.name}, ${city.country}`, `${city.name} City`].filter(Boolean);
    const direct = await call(WIKI, { ...ARTICLE, titles: [...new Set(titles)].join('|') });
    let pages = nearCity(direct.query && direct.query.pages, city);
    if (!pages.length) {
      const found = await call(WIKI, { ...ARTICLE, generator: 'search', gsrsearch: `${city.name} ${city.country}`, gsrlimit: '5' });
      pages = nearCity(found.query && found.query.pages, city);
    }
    const rank = (p) => { const i = titles.indexOf(p.title); return i < 0 ? 99 : i; };
    pages.sort((a, b) => rank(a) - rank(b) || (a.index || 0) - (b.index || 0));
    return pages.length ? toArticle(pages[0]) : null;
  });
}
/** Articles for up to 20 cities in one request. { sourceId: article } for those found by name. */
async function getCityArticles(cities) {
  const res = await call(WIKI, { ...ARTICLE, titles: [...new Set(cities.map((c) => c.name))].slice(0, 20).join('|') });
  const out = {};
  for (const city of cities) {
    const [page] = nearCity(res.query && res.query.pages, city).filter((p) => p.title.toLowerCase().startsWith(city.name.toLowerCase()));
    if (page) out[city.sourceId] = toArticle(page);
  }
  return out;
}
function getArticle(title) {
  return cached('mediawiki', `wiki:page:${title}`, 14 * DAY, async () => {
    const res = await call(WIKI, { ...ARTICLE, titles: title });
    const page = res.query && res.query.pages && res.query.pages[0];
    return page && !page.missing ? toArticle(page) : null;
  });
}

/** Popularity of Wikidata items: how many Wikipedia languages cover them. { Q243: 190 } */
async function getPopularity(ids) {
  const out = {};
  for (const part of chunk(ids, 50)) {
    const res = await call(DATA, { prop: 'pageprops', ppprop: 'wb-sitelinks', titles: part.join('|') });
    for (const p of (res.query && res.query.pages) || []) out[p.title] = Number(p.pageprops && p.pageprops['wb-sitelinks']) || 0;
  }
  return out;
}
/** English article title and label of Wikidata items. { Q243: { title, label } } */
async function getEntities(ids) {
  const out = {};
  for (const part of chunk(ids, 50)) {
    const res = await call(DATA, { action: 'wbgetentities', ids: part.join('|'), props: 'sitelinks|labels', sitefilter: 'enwiki', languages: 'en' });
    for (const [id, e] of Object.entries(res.entities || {})) {
      out[id] = { title: e.sitelinks && e.sitelinks.enwiki ? e.sitelinks.enwiki.title : '', label: e.labels && e.labels.en ? e.labels.en.value : '' };
    }
  }
  return out;
}
/** Photo and one-line description for many titles. { title: { description, imageUrl } } */
async function getCards(titles) {
  const out = {};
  for (const part of chunk(titles, 50)) {
    const res = await call(WIKI, { prop: 'pageimages|description', piprop: 'thumbnail', pithumbsize: '480', pilimit: '50', titles: part.join('|') });
    for (const p of (res.query && res.query.pages) || []) out[p.title] = { description: p.description || '', imageUrl: p.thumbnail ? p.thumbnail.source : '' };
  }
  return out;
}

const KINDS = [
  [/aquarium/i, 'aquarium'], [/\bzoo\b/i, 'zoo'], [/(theme|amusement) park/i, 'themepark'],
  [/(museum|museu\b|museo\b|musée)/i, 'museum'], [/(art gallery|gallery)/i, 'gallery'],
  [/(theatre|theater|teatro|opera house|concert hall|cultural cent(er|re))/i, 'theatre'],
  [/(cathedral|church|basilica|mosque|temple|synagogue|shrine|monastery|abbey|convent\b|chapel|basílica|igreja)/i, 'religious'],
  [/(viewpoint|observation|belvedere)/i, 'viewpoint'],
  [/(castle|palace|fort\b|fortress|ruins|archaeolog|citadel|city gate|aqueduct|historic)/i, 'historic'],
  [/(shopping (mall|centre|center)|department store)/i, 'shopping'], [/(food hall|market)/i, 'market'],
  [/(\bpark\b|garden|nature reserve)/i, 'park'], [/beach/i, 'beach'],
  [/(monument|memorial|square|statue|fountain|tower|bridge|landmark|elevator|funicular|skyscraper)/i, 'landmark'],
];
const NOT_A_SIGHT = /(football|stadium|company|government|agency|railway|school|university|college|airport|station|metro|parish|district|neighbou?rhood|municipality|embassy|diocese|hospital|event|battle|bank|newspaper|prison|team|line\b|destroyed|demolished|defunct)/i;
/**
 * Sort an article into a category, or null when it is not something to visit.
 * Only the words before "in ..." describe the place: "Building in Belém, Lisbon District" is not a district.
 */
function classify(title, description) {
  const head = String(description || '').split(/,| in | located | of the | near /i)[0];
  if (NOT_A_SIGHT.test(head) || /destroyed|demolished|former royal/i.test(description || '')) return null;
  const kind = KINDS.find(([re]) => re.test(title)) || KINDS.find(([re]) => re.test(head));
  return kind ? kind[1] : null;
}

const THEMES = [
  'museum OR gallery OR theatre OR opera',
  'castle OR palace OR tower OR monastery OR cathedral OR church OR temple OR monument OR bridge OR square',
  'park OR garden OR zoo OR aquarium OR viewpoint OR market OR beach',
];
/** Fallback for Overpass: the best linked Wikipedia articles near a point, sorted into our categories. */
async function getNearbyArticles(center, radiusKm) {
  const places = new Map();
  for (const theme of THEMES) {
    let res;
    try {
      res = await call(WIKI, {
        generator: 'search', gsrsearch: `nearcoord:${Math.round(radiusKm)}km,${center.latitude},${center.longitude} ${theme}`,
        gsrsort: 'incoming_links_desc', gsrlimit: '50', prop: 'description|pageimages|pageprops|coordinates', ppprop: 'wikibase_item',
        piprop: 'thumbnail', pithumbsize: '480', pilimit: '50', colimit: '50',
      });
    } catch (error) {
      if (!places.size) throw error;
      break; // one theme is enough to show something
    }
    for (const p of (res.query && res.query.pages) || []) {
      const spot = point(p);
      const category = classify(p.title, p.description);
      if (!spot || !category || km(spot, center) > radiusKm + 1) continue;
      places.set(p.pageid, {
        sourceId: `wiki:${p.pageid}`, name: p.title.replace(/ \([^)]*\)$/, ''), category, ...spot,
        wikidataId: (p.pageprops && p.pageprops.wikibase_item) || '', wikiTitle: p.title,
        summary: p.description || '', imageUrl: p.thumbnail ? p.thumbnail.source : '',
      });
    }
  }
  return [...places.values()];
}
module.exports = { getCityArticle, getCityArticles, getArticle, getPopularity, getEntities, getCards, getNearbyArticles, classify, tidy };
