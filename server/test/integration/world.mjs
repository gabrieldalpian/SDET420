// A fake outside world. Parse Server and MongoDB are real; only calls to other companies are stubbed.
import { startParse } from '../../parse.mjs';
import { rest } from '../../rest.mjs';
import { setupSchema, makeAdmin } from '../../setup.mjs';

const real = globalThis.fetch;
export const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

export const world = {
  down: new Set(), calls: [], pushes: [], deadTokens: new Set(), receipts: {}, rainOn: new Set(),
  reset() { this.down.clear(); this.calls.length = 0; this.pushes.length = 0; this.deadTokens.clear(); this.rainOn.clear(); },
};
const CITIES = [
  { id: 2267057, name: 'Lisbon', latitude: 38.72509, longitude: -9.1498, feature_code: 'PPLC', country_code: 'PT', timezone: 'UTC', population: 517802, country: 'Portugal', admin1: 'Lisbon District' },
  { id: 5160951, name: 'Lisbon', latitude: 40.772, longitude: -80.768, feature_code: 'PPLA2', country_code: 'US', timezone: 'America/New_York', population: 2727, country: 'United States', admin1: 'Ohio' },
  { id: 9999999, name: 'Lisbon Airport', latitude: 38.77, longitude: -9.13, feature_code: 'AIRP', country_code: 'PT', timezone: 'UTC', country: 'Portugal' },
];
const RATES = { 'USD:EUR': 0.9, 'EUR:USD': 1.1111, 'JPY:EUR': 0.006, 'JPY:USD': 0.0066, 'USD:USD': 1, 'EUR:JPY': 166 };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const tags = [
  { tourism: 'museum' }, { leisure: 'park' }, { historic: 'castle' }, { tourism: 'viewpoint' }, { amenity: 'marketplace' }, { tourism: 'gallery' },
];
const elements = Array.from({ length: 40 }, (_, i) => ({
  type: 'node', id: i + 1, lat: 38.72 + 0.001 * i * Math.sin(i), lon: -9.14 + 0.001 * i * Math.cos(i),
  tags: { name: `Lugar ${i}`, wikidata: `Q${1000 + i}`, ...tags[i % tags.length] },
}));

function answer(url, init) {
  const { host, searchParams: q, pathname } = url;
  if (host === 'geocoding-api.open-meteo.com') {
    if (pathname.endsWith('/get')) { const c = CITIES.find((x) => String(x.id) === q.get('id')); return c ? json(c) : json({}); }
    return json({ results: CITIES.filter((c) => c.name.toLowerCase().startsWith(q.get('name')) && (!q.get('countryCode') || c.country_code === q.get('countryCode'))) });
  }
  if (host === 'api.open-meteo.com') {
    const time = Array.from({ length: 16 }, (_, i) => day(i));
    const wet = time.map((d) => world.rainOn.has(d));
    return json({ timezone: 'UTC', current: { temperature_2m: 15, apparent_temperature: 14, weather_code: 1, wind_speed_10m: 9, relative_humidity_2m: 60 }, daily: {
      time, weather_code: wet.map((w) => (w ? 63 : 1)), temperature_2m_max: time.map(() => 17), temperature_2m_min: time.map(() => 9),
      precipitation_sum: wet.map((w) => (w ? 12 : 0)), precipitation_probability_max: wet.map((w) => (w ? 85 : 5)), wind_speed_10m_max: time.map(() => 14),
      uv_index_max: time.map(() => 2), sunrise: time.map((d) => `${d}T07:40`), sunset: time.map((d) => `${d}T17:20`),
    } });
  }
  if (host === 'en.wikipedia.org') {
    if ((q.get('gsrsearch') || '').startsWith('nearcoord')) {
      const [lat, lon] = q.get('gsrsearch').match(/km,([-\d.]+),([-\d.]+)/).slice(1).map(Number);
      return json({ query: { pages: [1, 2, 3].map((i) => ({ pageid: i, title: `Museum ${i}`, description: 'Museum in town', coordinates: [{ lat: lat + i / 500, lon }], pageprops: { wikibase_item: `Q${2000 + i}` } })).concat({ pageid: 9, title: 'Central Station', description: 'Railway station', coordinates: [{ lat, lon }] }) } });
    }
    return json({ query: { pages: (q.get('titles') || '').split('|').map((title) => ({ title, extract: `${title} is a place. It has history.`, description: 'Place', fullurl: 'https://en.wikipedia.org/wiki/X', thumbnail: { source: 'https://img/x.jpg' }, coordinates: [{ lat: 38.72, lon: -9.14 }] })) } });
  }
  if (host === 'www.wikidata.org') {
    if (q.get('action') === 'wbgetentities') return json({ entities: Object.fromEntries(q.get('ids').split('|').map((id) => [id, { sitelinks: { enwiki: { title: `Place ${id}` } }, labels: { en: { value: `Place ${id}` } } }])) });
    return json({ query: { pages: q.get('titles').split('|').map((title) => ({ title, pageprops: { 'wb-sitelinks': String(1100 - Number(title.slice(1)) > 0 ? 1100 - Number(title.slice(1)) : 3) } })) } });
  }
  if (host === 'api.frankfurter.dev') {
    if (pathname.endsWith('/currencies')) return json(['USD', 'EUR', 'JPY'].map((c) => ({ iso_code: c, iso_numeric: '1', name: c, symbol: c, type: 'currency', end_date: day(0) })).concat({ iso_code: 'ADA', iso_numeric: null, type: 'crypto', end_date: day(0) }));
    const rate = RATES[`${q.get('base')}:${q.get('quotes')}`];
    return json(rate ? [{ date: q.get('date') || day(0), base: q.get('base'), quote: q.get('quotes'), rate }] : []);
  }
  if (host === 'date.nager.at') return json([{ date: day(6), name: 'Test Holiday', localName: 'Feriado', global: true }]);
  if (host.includes('overpass')) return json({ elements });
  if (host === 'exp.host') {
    const body = JSON.parse(init.body);
    if (pathname.endsWith('/getReceipts')) return json({ data: Object.fromEntries(body.ids.filter((id) => world.receipts[id]).map((id) => [id, world.receipts[id]])) });
    world.pushes.push(...body);
    return json({ data: body.map((m) => (world.deadTokens.has(m.to) ? { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: `ticket-${world.pushes.indexOf(m)}-${Date.now()}` })) });
  }
  throw new Error(`Test reached a host that is not stubbed: ${host}`);
}
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url || input);
  if (['127.0.0.1', 'localhost'].includes(url.hostname)) return real(input, init);
  world.calls.push(url.host);
  if ([...world.down].some((h) => url.host.includes(h))) return new Response('<html>busy</html>', { status: 502 });
  return answer(url, init);
};

const keys = { appId: 'test-app', jsKey: 'test-js', masterKey: 'test-master' };
export async function boot(port) {
  const server = await startParse({ port, ...keys });
  const api = rest({ serverURL: server.serverURL, ...keys });
  await setupSchema(api);
  let n = 0;
  /** A signed-in person: { id, email, session, run(fn, params) } */
  const person = async (name) => {
    const email = `${name.toLowerCase()}.${++n}@example.com`;
    const u = await api.signUp(email, 'password123', name);
    return { id: u.objectId, email, name, session: u.sessionToken, run: (fn, p) => api.run(fn, p, u.sessionToken) };
  };
  const admin = async (name) => { const p = await person(name); await makeAdmin(api, p.email); return p; };
  const job = async (name) => {
    const before = (await api.find('JobRun', { job: name })).length;
    await api.call('POST', `/jobs/${name}`, {}, { master: true });
    for (let i = 0; i < 100; i++) {
      await new Promise((r) => setTimeout(r, 60));
      const runs = (await api.find('JobRun', { job: name })).filter((r) => r.status !== 'running');
      if (runs.length > before) return runs.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    }
    throw new Error(`${name} did not finish`);
  };
  const trip = async (p, extra = {}) => (await p.run('createTrip', {
    destinationId: '2267057', startDate: day(5), endDate: day(8), budget: 100000, currency: 'EUR', interests: ['art', 'nature'], ...extra,
  })).trip;
  /** Make it rain on these days and forget the cached forecast. */
  const rain = async (...days) => {
    days.forEach((d) => world.rainOn.add(d));
    for (const c of await api.find('APICache', { api: 'open-meteo' })) await api.call('DELETE', `/classes/APICache/${c.objectId}`, undefined, { master: true });
  };
  return { server, api, person, admin, job, trip, rain };
}
export const token = (s) => `ExponentPushToken[${s.padEnd(22, 'x')}]`;
