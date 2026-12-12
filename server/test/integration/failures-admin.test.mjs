// API failures (cache, fallback, error state) and the admin panel.
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { boot, world, day, token } from './world.mjs';

let t;
before(async () => { t = await boot(1442); });
after(() => t.server.stop());
beforeEach(() => world.reset());
const rejects = (promise, code, text) => assert.rejects(promise, (e) => {
  assert.equal(e.code, code, `${e.code}: ${e.message}`);
  if (text) assert.match(e.message, text);
  return true;
});
const expire = async () => {
  for (const c of await t.api.find('APICache')) await t.api.call('PUT', `/classes/APICache/${c.objectId}`, { expiresAt: { __type: 'Date', iso: new Date(0).toISOString() } }, { master: true });
};

test('cache: the second request does not call the API', async () => {
  const ana = await t.person('Ana');
  const first = await ana.run('convertCurrency', { amount: 10000, from: 'USD', to: 'EUR' });
  assert.equal(first.converted, 9000);
  const calls = world.calls.length;
  const second = await ana.run('convertCurrency', { amount: 5000, from: 'USD', to: 'EUR' });
  assert.equal(second.converted, 4500);
  assert.equal(second.fetchedAt, first.fetchedAt);
  assert.equal(world.calls.length, calls);
});

test('API down with an old copy: old data, marked stale with its time', async () => {
  const ana = await t.person('Ana');
  const { destination } = await ana.run('getDestination', { destinationId: '2267057' });
  const fresh = await ana.run('getWeather', { destinationId: destination.id });
  assert.equal(fresh.stale, false);
  await expire();
  world.down.add('api.open-meteo.com');
  const old = await ana.run('getWeather', { destinationId: destination.id });
  assert.equal(old.stale, true);
  assert.equal(old.fetchedAt, fresh.fetchedAt);
});

test('API down without a copy: readable error 1001, then recovery', async () => {
  const ana = await t.person('Ana');
  world.down.add('frankfurter');
  await rejects(ana.run('convertCurrency', { amount: 100, from: 'EUR', to: 'JPY' }), 1001, /exchange rate service is not answering/);
  world.down.clear();
  assert.equal((await ana.run('convertCurrency', { amount: 100, from: 'EUR', to: 'JPY' })).converted, 166);
});

test('Overpass down: sights come from Wikipedia instead', async () => {
  const ana = await t.person('Ana');
  world.down.add('overpass');
  const r = await ana.run('recommendAttractions', { destinationId: '5160951' });
  assert.equal(r.source, 'wikipedia');
  assert.equal(r.attractions.length, 3);
  assert.equal(r.attractions[0].category, 'museum');
});

test('trip pages still open when weather and holidays are down', async () => {
  const ana = await t.person('Ana');
  await expire();
  world.down.add('open-meteo.com').add('nager');
  const trip = await t.trip(ana);
  const s = await ana.run('getTripSummary', { tripId: trip.id });
  assert.equal(s.trip.id, trip.id);
});

test('admin: the server rejects everyone else', async () => {
  const eve = await t.person('Eve');
  const all = ['adminMe', 'adminDashboard', 'adminListUsers', 'adminSetUserStatus', 'adminListTrips', 'adminApiUsage', 'adminListNotifications', 'adminCheckReceipts', 'adminGetSettings', 'adminSaveSettings', 'adminRunJob'];
  for (const fn of all) {
    await rejects(eve.run(fn, {}), 119, /not an administrator/);
    await rejects(t.api.run(fn, {}), 209);
  }
  await rejects(eve.run('sendPushNotification', { target: 'all', confirm: true, title: 'x', message: 'x', requestId: 'abcdefgh' }), 119);
  await assert.rejects(t.api.call('POST', '/jobs/sendTripReminders', {}, { session: eve.session }));
});

test('admin: broadcast needs confirmation, is logged, and a double click sends once', async () => {
  const [boss, ana] = [await t.admin('Boss'), await t.person('Ana')];
  await ana.run('registerDevice', { expoToken: token('ana-broadcast'), platform: 'ios' });
  const push = { target: 'all', title: 'Hello', message: 'Service update', requestId: 'request-0001' };
  await rejects(boss.run('sendPushNotification', push), 142, /Confirm/);
  await rejects(boss.run('sendPushNotification', { ...push, confirm: true, route: 'https://evil.example' }), 142);
  const sent = await boss.run('sendPushNotification', { ...push, confirm: true });
  assert.equal(sent.sent, 1);
  const twice = await boss.run('sendPushNotification', { ...push, confirm: true });
  assert.equal(twice.statuses.duplicate, twice.recipients);
  assert.equal(world.pushes.length, 1);
  const { audit } = await boss.run('adminDashboard');
  assert.equal(audit[0].action, 'broadcast');
  const history = await boss.run('adminListNotifications', { type: 'announcement' });
  assert.ok(history.total >= 2);
});

test('admin: disabling an account signs it out and blocks sign-in', async () => {
  const [boss, eve] = [await t.admin('Boss'), await t.person('Eve')];
  await rejects(boss.run('adminSetUserStatus', { userId: eve.id, disabled: true }), 142, /Confirm/);
  await rejects(boss.run('adminSetUserStatus', { userId: boss.id, disabled: true, confirm: true }), 119);
  await boss.run('adminSetUserStatus', { userId: eve.id, disabled: true, confirm: true });
  await rejects(t.api.logIn(eve.email, 'password123'), 119, /disabled/);
  await new Promise((r) => setTimeout(r, 5500)); // Parse caches sessions for 5 seconds
  await rejects(eve.run('getProfile'), 209);
  const { users } = await boss.run('adminListUsers', { search: eve.email, status: 'disabled' });
  assert.equal(users.length, 1);
  await boss.run('adminSetUserStatus', { userId: eve.id, disabled: false });
  assert.ok((await t.api.logIn(eve.email, 'password123')).sessionToken);
});

test('admin: trips show metadata only', async () => {
  const [boss, ana] = [await t.admin('Boss'), await t.person('Ana')];
  await t.trip(ana, { title: 'Secret proposal', notes: 'ring' });
  const { trips } = await boss.run('adminListTrips', {});
  const text = JSON.stringify(trips);
  assert.ok(trips.length && !/Secret|ring|budget|spent/.test(text), text.slice(0, 200));
});

test('admin: settings are validated and change behaviour; failures can be simulated', async () => {
  const [boss, ana] = [await t.admin('Boss'), await t.person('Ana')];
  await rejects(boss.run('adminSaveSettings', { settings: { dailyActivityLimit: 99 } }), 142);
  await rejects(boss.run('adminSaveSettings', { settings: { masterKey: 'x' } }), 142, /Unknown/);
  await boss.run('adminSaveSettings', { settings: { dailyActivityLimit: 2, simulateFailures: ['nager', 'geocoding'] } });
  const trip = await t.trip(ana);
  const plan = await ana.run('generateItinerary', { tripId: trip.id, pace: 'packed' });
  assert.ok(plan.days.every((d) => d.activities.length <= 2));
  await rejects(ana.run('searchDestinations', { query: 'Paris' }), 1001, /City search/);
  const usage = await boss.run('adminApiUsage', { hours: 24 });
  assert.ok(usage.apis.find((a) => a.api === 'geocoding').failures > 0);
  assert.match(usage.failures[0].error, /Simulated/);
  await boss.run('adminSaveSettings', { settings: { dailyActivityLimit: 6, simulateFailures: [] } });
  assert.ok((await ana.run('searchDestinations', { query: 'Lisbon' })).results.length);
});

test('admin: can run a job and see the result', async () => {
  const [boss, ana] = [await t.admin('Boss'), await t.person('Ana')];
  await t.trip(ana, { startDate: day(2), endDate: day(4) });
  const r = await boss.run('adminRunJob', { job: 'sendTripReminders' });
  assert.ok(r.stats.sent >= 1);
  assert.equal((await boss.run('adminDashboard')).runs[0].trigger, 'admin');
  await rejects(boss.run('adminRunJob', { job: 'constructor' }), 142);
});
