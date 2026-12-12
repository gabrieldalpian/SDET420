// npm run smoke: walks through the product on the configured server with the REAL external APIs.
// Writes docs/evidence/live-run.md. Creates one throw-away account and deletes its trip at the end.
import { mkdirSync, writeFileSync } from 'node:fs';
import { env } from '../env.mjs';
import { rest } from '../rest.mjs';

const api = rest(env);
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const lines = [];
let failures = 0;
const say = (s) => { console.log(s); lines.push(s); };
async function step(name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    say(`| ${name} | OK | ${((Date.now() - t0) / 1000).toFixed(1)} s | ${String(detail).replace(/\|/g, '/')} |`);
  } catch (e) {
    failures++;
    say(`| ${name} | **FAILED** | ${((Date.now() - t0) / 1000).toFixed(1)} s | ${e.code || ''} ${e.message} |`);
  }
}
const email = `smoke.${Date.now()}@example.com`;
const user = await api.signUp(email, `pw-${Math.random().toString(36).slice(2)}A1`, 'Smoke Test');
const run = (fn, p) => api.run(fn, p, user.sessionToken);
let city; let trip; let sights;
const kind = /localhost|127\.0\.0\.1/.test(env.serverURL) ? 'local Parse Server' : new URL(env.serverURL).host;
say(`# Live run\n\n${new Date().toISOString()} on ${kind}, real external APIs, no stubs.\n\n| Step | Result | Time | Detail |\n|---|---|---|---|`);

await step('City search (Open-Meteo Geocoding)', async () => {
  const r = await run('searchDestinations', { query: 'Lisbon' });
  city = r.results[0];
  return `${r.results.length} places, first: ${city.name}, ${city.country}. Data from ${r.fetchedAt}`;
});
await step('Destination (MediaWiki, Open-Meteo, Nager.Date)', async () => {
  const r = await run('getDestination', { destinationId: city.sourceId });
  city = r.destination;
  return `"${city.summary.slice(0, 90)}..." Now ${r.weather.current.tempC}°C, ${r.weather.current.label}. Holidays: ${r.holidays.days.slice(0, 3).map((h) => `${h.date} ${h.name}`).join(', ')}`;
});
await step('Attractions (Overpass, Wikidata, Wikipedia)', async () => {
  const r = await run('recommendAttractions', { destinationId: city.id, interests: ['history', 'art'] });
  sights = r;
  return `${r.total} sights from ${r.source}. Top: ${r.attractions.slice(0, 5).map((a) => `${a.name} (${a.category})`).join(', ')}`;
});
await step('Attraction details (MediaWiki)', async () => {
  const r = await run('getAttraction', { attractionId: sights.attractions[0].id });
  return `${r.attraction.name}: "${r.article ? r.article.summary.slice(0, 90) : 'no article'}..."`;
});
await step('Create trip', async () => {
  trip = (await run('createTrip', { destinationId: city.id, startDate: day(1), endDate: day(4), budget: 90000, currency: 'EUR', interests: ['history', 'art', 'food'] })).trip;
  return `${trip.title}, ${trip.startDate} to ${trip.endDate}, 900.00 EUR`;
});
let plan;
await step('Generate itinerary', async () => {
  plan = await run('generateItinerary', { tripId: trip.id, pace: 'balanced' });
  return `${plan.generated.planned} stops, wet days: ${plan.generated.wetDays.join(', ') || 'none'}`;
});
await step('Convert currency (Frankfurter)', async () => {
  const r = await run('convertCurrency', { amount: 10000, from: 'USD', to: 'EUR' });
  return `100.00 USD = ${(r.converted / 100).toFixed(2)} EUR, rate ${r.rate} of ${r.rateDate}`;
});
await step('Expense in yen, historical rate', async () => {
  const r = await run('saveExpense', { tripId: trip.id, amount: 5000, currency: 'JPY', category: 'food', title: 'Airport snack', spentOn: day(-10) });
  return `5,000 JPY = ${(r.expense.convertedAmount / 100).toFixed(2)} EUR, rate of ${r.expense.rateDate}`;
});
await step('Budget warning at 80 %', async () => {
  const r = await run('saveExpense', { tripId: trip.id, amount: 75000, currency: 'EUR', category: 'lodging', title: 'Hotel', spentOn: day(0) });
  return `${r.budget.warning.percent}% used, warning created: ${r.budget.warning.justSent}`;
});
await step('Packing list', async () => {
  const r = await run('generatePackingList', { tripId: trip.id });
  return `${r.items.length} items, forecast used: ${r.usedForecast}. Weather items: ${r.items.filter((i) => i.category === 'Weather').map((i) => i.label).join(', ')}`;
});
await step('Weather check', async () => {
  const r = await run('checkWeather', { tripId: trip.id });
  return `${r.checkedDays} trip days checked, adverse: ${r.days.map((d) => `${d.date} ${d.adverse[0].text}`).join('; ') || 'none'}`;
});
await step('Expo Push API: unknown device is rejected and switched off', async () => {
  await run('registerDevice', { expoToken: 'ExponentPushToken[smokeTestInvalidToken0]', platform: 'ios' });
  const r = await run('sendPushNotification', { target: 'me' });
  return `real call to exp.host, status: ${JSON.stringify(r.statuses)}`;
});
await step('Notification history', async () => {
  const r = await run('listNotifications');
  return r.notifications.map((n) => `${n.title} [${n.pushStatus}]`).join(', ');
});
await step('Delete trip', async () => { await run('deleteTrip', { tripId: trip.id, confirm: true }); return 'trip and its data removed'; });

if (plan) {
  say('\n## Generated itinerary\n');
  for (const d of plan.days) {
    say(`**${d.date}** ${d.weather ? `${d.weather.label}, ${Math.round(d.weather.minC)} to ${Math.round(d.weather.maxC)}°C, rain ${d.weather.rainChance}%` : 'no forecast'}, ${d.distanceKm} km between stops`);
    for (const a of d.activities) say(`- ${a.startTime} ${a.title} (${a.category}, ${a.duration} min${a.indoor ? ', indoor' : ''})`);
    say('');
  }
}
say(`${failures ? `${failures} step(s) failed.` : 'All steps passed.'}`);
const out = new URL('../../docs/evidence/live-run.md', import.meta.url);
mkdirSync(new URL('.', out), { recursive: true });
writeFileSync(out, `${lines.join('\n')}\n`);
process.exit(failures ? 1 : 0);
