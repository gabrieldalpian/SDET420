// Acceptance tests from section 14 of the assignment, on a real Parse Server.
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { boot, world, day, token } from './world.mjs';

let t;
before(async () => { t = await boot(1441); });
after(() => t.server.stop());
beforeEach(() => world.reset());
const rejects = (promise, code, text) => assert.rejects(promise, (e) => {
  assert.equal(e.code, code, `${e.code}: ${e.message}`);
  if (text) assert.match(e.message, text);
  return true;
});

test('account: register, sign in, reset password, sign out', async () => {
  const ana = await t.person('Ana');
  const me = await ana.run('getProfile');
  assert.equal(me.user.displayName, 'Ana');
  assert.equal(me.isAdmin, false);
  assert.equal(me.preferences.alerts.weather_alert, true);
  const again = await t.api.logIn(ana.email, 'password123');
  assert.ok(again.sessionToken);
  await rejects(t.api.logIn(ana.email, 'wrong-password'), 101);
  await rejects(t.api.signUp(ana.email, 'password123', 'Copy'), 202);
  await rejects(t.api.signUp('short@example.com', 'short', 'S'), 142, /8 characters/);
  await t.api.call('POST', '/requestPasswordReset', { email: ana.email });
  const mail = t.server.outbox.find((m) => m.to === ana.email && m.kind === 'reset');
  assert.match(mail.link, /request_password_reset\?token=/);
  await t.api.call('POST', '/logout', {}, { session: again.sessionToken });
  await rejects(t.api.run('getProfile', {}, again.sessionToken), 209);
  await rejects(t.api.run('getProfile', {}), 209);
});

test('account: nobody can list accounts or change protected fields', async () => {
  const [ana, eve] = [await t.person('Ana'), await t.person('Eve')];
  await rejects(t.api.find('_User', {}, { session: eve.session }), 119);
  await assert.rejects(t.api.call('GET', `/users/${ana.id}`, undefined, { session: eve.session }));
  await assert.rejects(t.api.call('PUT', `/users/${ana.id}`, { displayName: 'Hacked' }, { session: eve.session }));
  await rejects(t.api.call('PUT', `/users/${eve.id}`, { disabled: false, isAdmin: true }, { session: eve.session }), 119);
  await t.api.call('PUT', `/users/${eve.id}`, { displayName: 'Eva' }, { session: eve.session });
  assert.equal((await eve.run('getProfile')).user.displayName, 'Eva');
});

test('discovery: search a real city, filter, open it, rank sights', async () => {
  const ana = await t.person('Ana');
  await ana.run('savePreferences', { interests: ['nature'] });
  const found = await ana.run('searchDestinations', { query: 'Lisbon' });
  assert.deepEqual(found.results.map((r) => r.countryCode), ['PT', 'US'], 'airport is filtered out');
  assert.equal((await ana.run('searchDestinations', { query: 'Lisbon', filter: 'capitals' })).results.length, 1);
  const d = await ana.run('getDestination', { destinationId: found.results[0].sourceId });
  assert.equal(d.destination.name, 'Lisbon');
  assert.ok(d.destination.summary && d.weather.fetchedAt);
  assert.equal(d.holidays.days[0].name, 'Test Holiday');
  const sights = await ana.run('recommendAttractions', { destinationId: d.destination.id });
  assert.equal(sights.source, 'overpass');
  assert.equal(sights.attractions.length, 40);
  assert.ok(sights.attractions[0].matched.includes('nature'));
  const parks = await ana.run('recommendAttractions', { destinationId: d.destination.id, category: 'park' });
  assert.ok(parks.attractions.length && parks.attractions.every((a) => a.category === 'park'));
  const one = await ana.run('getAttraction', { attractionId: parks.attractions[0].id });
  assert.ok(one.article.summary && one.osmUrl);
});

test('favourites: saving twice at the same moment keeps one row', async () => {
  const ana = await t.person('Ana');
  const { destination } = await ana.run('getDestination', { destinationId: '2267057' });
  await Promise.all([1, 2, 3, 4].map(() => ana.run('toggleFavorite', { destinationId: destination.id, favorite: true })));
  assert.equal((await t.api.find('Favorite', { user: { __type: 'Pointer', className: '_User', objectId: ana.id } })).length, 1);
  assert.equal((await ana.run('listFavorites')).destinations.length, 1);
  await ana.run('toggleFavorite', { destinationId: destination.id });
  assert.equal((await ana.run('listFavorites')).destinations.length, 0);
});

test('trip: input is validated on the server', async () => {
  const ana = await t.person('Ana');
  await rejects(t.trip(ana, { endDate: day(1) }), 142, /ends before/);
  await rejects(t.trip(ana, { endDate: day(60) }), 142, /30 days/);
  await rejects(t.trip(ana, { startDate: '2027-02-31' }), 142);
  await rejects(t.trip(ana, { budget: 10.5 }), 142);
  await rejects(t.trip(ana, { interests: ['hacking'] }), 142);
  await rejects(t.trip(ana, { currency: 'euro' }), 142);
});

test('itinerary: generate, persist, edit, keep manual stops, optimise', async () => {
  const ana = await t.person('Ana');
  await t.rain(day(6));
  const trip = await t.trip(ana);
  const made = await ana.run('generateItinerary', { tripId: trip.id, pace: 'balanced' });
  assert.equal(made.days.length, 4);
  assert.ok(made.generated.planned >= 12);
  assert.deepEqual(made.generated.wetDays, [day(6)]);
  const wet = made.days[1].activities;
  assert.ok(wet.filter((a) => a.indoor).length / wet.length >= 0.75, 'rainy day is mostly indoor');
  assert.deepEqual(made.days[1].holidays, ['Test Holiday']);
  const ids = made.days.flatMap((d) => d.activities.map((a) => a.attractionId));
  assert.equal(new Set(ids).size, ids.length, 'no sight twice');

  // A new session reads the same plan (persistence after restart).
  const { sessionToken } = await t.api.logIn(ana.email, 'password123');
  const read = await t.api.run('getItinerary', { tripId: trip.id }, sessionToken);
  assert.deepEqual(read.days.map((d) => d.activities.map((a) => a.id)), made.days.map((d) => d.activities.map((a) => a.id)));

  const date = made.days[0].date;
  const order = made.days[0].activities.map((a) => a.id).reverse();
  const moved = await ana.run('reorderActivities', { tripId: trip.id, date, activityIds: order });
  assert.deepEqual(moved.days[0].activities.map((a) => a.id), order);
  const times = moved.days[0].activities.map((a) => a.startTime);
  assert.deepEqual(times, times.slice().sort());

  const first = moved.days[0].activities[0];
  await rejects(ana.run('saveActivity', { tripId: trip.id, date, title: 'Clash', startTime: first.startTime, duration: 30 }), 142, /overlap/);
  const added = await ana.run('saveActivity', { tripId: trip.id, date: day(8), title: 'Dinner with Rui', category: 'food', startTime: '20:00', duration: 90 });
  assert.equal(added.activity.source, 'manual');
  const shifted = await ana.run('saveActivity', { tripId: trip.id, activityId: first.id, date: day(7) });
  assert.ok(shifted.days[2].activities.some((a) => a.id === first.id));

  const again = await ana.run('generateItinerary', { tripId: trip.id, pace: 'relaxed' });
  const titles = again.days.flatMap((d) => d.activities.map((a) => a.title));
  assert.ok(titles.includes('Dinner with Rui') && titles.includes(first.title));
  assert.equal(new Set(titles).size, titles.length);
  assert.equal(again.generated.kept, 2);

  const better = await ana.run('optimizeItinerary', { tripId: trip.id });
  assert.ok(better.optimized.afterKm <= better.optimized.beforeKm);
  assert.ok(better.days[3].activities.some((a) => a.title === 'Dinner with Rui'), 'manual stop stays on its day');
  const gone = await ana.run('deleteActivity', { tripId: trip.id, activityId: first.id });
  assert.ok(!gone.days.flatMap((d) => d.activities).some((a) => a.id === first.id));
});

test('itinerary: dates beyond the forecast are planned without weather', async () => {
  const ana = await t.person('Ana');
  const trip = await t.trip(ana, { startDate: day(90), endDate: day(92) });
  const made = await ana.run('generateItinerary', { tripId: trip.id });
  assert.equal(made.generated.daysWithoutForecast, 3);
  assert.ok(made.days.every((d) => d.weather === null && d.activities.length));
});

test('trip dates: plan moves along, and losing days needs confirmation', async () => {
  const ana = await t.person('Ana');
  const trip = await t.trip(ana);
  const made = await ana.run('generateItinerary', { tripId: trip.id });
  await ana.run('updateTrip', { tripId: trip.id, startDate: day(6), endDate: day(9) });
  const moved = await ana.run('getItinerary', { tripId: trip.id });
  assert.deepEqual(moved.days[0].activities.map((a) => a.id), made.days[0].activities.map((a) => a.id));
  await rejects(ana.run('updateTrip', { tripId: trip.id, startDate: day(6), endDate: day(7) }), 1002);
  const cut = await ana.run('updateTrip', { tripId: trip.id, startDate: day(6), endDate: day(7), confirmRemoveDays: true });
  assert.ok(cut.removedActivities > 0);
  assert.equal((await ana.run('getItinerary', { tripId: trip.id })).days.length, 2);
});

test('budget: currencies, totals after add/edit/delete, one warning at 80 %', async () => {
  const ana = await t.person('Ana');
  await ana.run('registerDevice', { expoToken: token('ana-budget'), platform: 'ios' });
  const trip = await t.trip(ana);
  const add = (p) => ana.run('saveExpense', { tripId: trip.id, category: 'food', spentOn: day(0), title: 'X', ...p });
  const a = await add({ amount: 10000, currency: 'USD' });
  assert.equal(a.expense.convertedAmount, 9000);
  assert.equal(a.expense.rate, 0.9);
  const b = await add({ amount: 1000000, currency: 'JPY', category: 'lodging' });
  assert.equal(b.expense.convertedAmount, 600000, '1,000,000 yen × 0.006 = 6,000.00 EUR');
  assert.equal(b.budget.spent, 609000);
  await ana.run('deleteExpense', { tripId: trip.id, expenseId: b.expense.id });
  await ana.run('updateTrip', { tripId: trip.id, budget: 200000 });
  world.pushes.length = 0;

  let r = await add({ amount: 150000, currency: 'EUR' });
  assert.equal(r.budget.spent, 159000);
  assert.equal(r.budget.warning, null);
  r = await add({ amount: 1000, currency: 'EUR' });
  assert.equal(r.budget.spent, 160000);
  assert.deepEqual(r.budget.warning, { percent: 80, over: false, justSent: true });
  assert.equal(world.pushes.length, 1);
  assert.equal(world.pushes[0].data.route, `/trip/${trip.id}/budget`);
  r = await add({ amount: 100, currency: 'EUR' });
  assert.equal(r.budget.warning.justSent, false);
  assert.equal(world.pushes.length, 1, 'second crossing is silent');

  const edited = await ana.run('saveExpense', { tripId: trip.id, expenseId: a.expense.id, amount: 20000, currency: 'USD', category: 'transport', spentOn: day(0), title: 'Train' });
  assert.equal(edited.budget.byCategory.transport, 18000);
  const all = await ana.run('listExpenses', { tripId: trip.id });
  assert.equal(all.total, edited.budget.spent);
  assert.equal((await ana.run('listExpenses', { tripId: trip.id, category: 'transport' })).expenses.length, 1);

  // Switching the trip currency converts everything.
  await ana.run('updateTrip', { tripId: trip.id, currency: 'USD', budget: 500000 });
  const usd = await ana.run('calculateTripBudget', { tripId: trip.id });
  assert.equal(usd.budget.currency, 'USD');
  assert.equal(usd.budget.byCategory.transport, 20000);
});

test('packing: suggestions, completed state persists, manual items survive', async () => {
  const ana = await t.person('Ana');
  await t.rain(day(6));
  const trip = await t.trip(ana);
  const list = await ana.run('generatePackingList', { tripId: trip.id });
  assert.ok(list.usedForecast && list.items.some((i) => i.label === 'Rain jacket'));
  const passport = list.items.find((i) => i.label === 'Passport');
  await ana.run('savePackingItem', { tripId: trip.id, itemId: passport.id, completed: true });
  await ana.run('savePackingItem', { tripId: trip.id, label: 'Grandma’s gift' });
  await rejects(ana.run('savePackingItem', { tripId: trip.id, label: '  GRANDMA’S  gift ' }), 142, /already/);
  const again = await ana.run('generatePackingList', { tripId: trip.id });
  assert.equal(again.added, 0);
  assert.equal(again.items.find((i) => i.id === passport.id).completed, true);
  assert.ok(again.items.some((i) => i.label === 'Grandma’s gift' && i.source === 'manual'));
});

test('companions: strangers see nothing, invite, roles, removal', async () => {
  const [ana, leo, eve] = [await t.person('Ana'), await t.person('Leo'), await t.person('Eve')];
  await leo.run('registerDevice', { expoToken: token('leo'), platform: 'android' });
  const trip = await t.trip(ana);
  const expense = { tripId: trip.id, amount: 500, currency: 'EUR', category: 'food', spentOn: day(0), title: 'Coffee' };
  const { expense: anas } = await ana.run('saveExpense', expense);

  const functions = ['getTripSummary', 'getItinerary', 'listExpenses', 'calculateTripBudget', 'listPacking', 'listTripMembers', 'generateItinerary', 'checkWeather', 'getWeather', 'generatePackingList', 'optimizeItinerary', 'updateTrip', 'deleteTrip'];
  for (const fn of functions) await rejects(eve.run(fn, { tripId: trip.id, confirm: true }), 101, /Trip not found/);
  for (const c of ['Trip', 'Expense', 'TripMember', 'Notification']) {
    assert.equal((await t.api.find(c, {}, { session: eve.session })).length, 0, `${c} is hidden by its ACL`);
  }
  assert.equal((await t.api.find('Expense', {}, { session: ana.session })).length, 1, 'members can read through the role');
  await assert.rejects(t.api.find('Expense', {}, {}), 'no session, no data');
  await rejects(t.api.call('POST', '/classes/Expense', { title: 'x' }, { session: ana.session }), 119);
  await rejects(t.api.call('DELETE', `/classes/Trip/${trip.id}`, undefined, { session: ana.session }), 119);
  for (const c of ['APICache', 'DeviceToken', 'AppConfig', 'AdminLog', 'ApiLog', 'JobRun']) await rejects(t.api.find(c, {}, { session: ana.session }), 119);

  await ana.run('inviteTripMember', { tripId: trip.id, email: leo.email.toUpperCase(), role: 'viewer' });
  await rejects(ana.run('inviteTripMember', { tripId: trip.id, email: leo.email }), 142, /open invitation/);
  assert.equal(world.pushes.length, 1);
  assert.equal(world.pushes[0].title, 'Trip invitation');
  await rejects(leo.run('getTripSummary', { tripId: trip.id }), 101);
  const { invitations } = await leo.run('listTrips');
  assert.equal(invitations.length, 1);
  await rejects(eve.run('respondToInvite', { memberId: invitations[0].id, accept: true }), 101);
  await leo.run('respondToInvite', { memberId: invitations[0].id, accept: true });

  assert.equal((await leo.run('getTripSummary', { tripId: trip.id })).trip.role, 'viewer');
  assert.equal((await t.api.find('Expense', {}, { session: leo.session })).length, 1);
  await rejects(leo.run('saveExpense', expense), 119, /not change/);
  await rejects(leo.run('inviteTripMember', { tripId: trip.id, email: eve.email }), 119, /owner/);
  const { members } = await ana.run('updateTripMember', { tripId: trip.id, memberId: invitations[0].id, role: 'editor' });
  assert.equal(members.find((m) => m.name === 'Leo').role, 'editor');
  await leo.run('saveExpense', expense);
  await rejects(leo.run('deleteExpense', { tripId: trip.id, expenseId: anas.id }), 119, /you added/);
  assert.equal((await leo.run('listTripMembers', { tripId: trip.id })).members.find((m) => m.name === 'Ana').email, '');

  await ana.run('removeTripMember', { tripId: trip.id, memberId: invitations[0].id });
  await rejects(leo.run('getTripSummary', { tripId: trip.id }), 101);
  await new Promise((r) => setTimeout(r, 5500)); // Parse caches roles for 5 seconds
  assert.equal((await t.api.find('Expense', {}, { session: leo.session })).length, 0, 'raw access ends too');
  await ana.run('inviteTripMember', { tripId: trip.id, email: leo.email });
  assert.equal((await leo.run('listTrips')).invitations.length, 1, 'can be invited again');
});

test('companions: an invitation waits for someone who signs up later', async () => {
  const ana = await t.person('Ana');
  const trip = await t.trip(ana);
  await ana.run('inviteTripMember', { tripId: trip.id, email: 'new.friend@example.com' });
  const u = await t.api.signUp('New.Friend@example.com', 'password123', 'Mia');
  assert.equal((await t.api.run('listTrips', {}, u.sessionToken)).invitations.length, 1);
  assert.equal((await t.api.run('listNotifications', {}, u.sessionToken)).unread, 1);
});

test('push: opt-out, dead tokens, device moves to the next account, receipts', async () => {
  const [ana, leo] = [await t.person('Ana'), await t.person('Leo')];
  await rejects(ana.run('registerDevice', { expoToken: 'nonsense', platform: 'ios' }), 142);
  const [good, dead] = [token('good-phone'), token('dead-phone')];
  await Promise.all([1, 2, 3].map(() => ana.run('registerDevice', { expoToken: good, platform: 'ios' })));
  await ana.run('registerDevice', { expoToken: dead, platform: 'android' });
  assert.equal((await t.api.find('DeviceToken', { expoToken: good })).length, 1);
  world.deadTokens.add(dead);
  const trip = await t.trip(ana);
  await ana.run('generateItinerary', { tripId: trip.id });
  assert.equal(world.pushes.length, 2);
  assert.equal(world.pushes[0].data.route, `/trip/${trip.id}/itinerary`);
  const [off] = await t.api.find('DeviceToken', { expoToken: dead });
  assert.equal(off.active, false);
  assert.equal(off.disabledReason, 'DeviceNotRegistered');

  const [row] = await t.api.find('Notification', { type: 'itinerary_ready', recipient: { __type: 'Pointer', className: '_User', objectId: ana.id } });
  assert.equal(row.pushStatus, 'sent');
  world.receipts[row.tickets.find((x) => x.status === 'ok').id] = { status: 'ok' };
  const boss = await t.admin('Boss');
  await boss.run('adminCheckReceipts');
  assert.equal((await t.api.find('Notification', { objectId: row.objectId }))[0].pushStatus, 'delivered');

  await ana.run('savePreferences', { alerts: { itinerary_ready: false } });
  world.pushes.length = 0;
  await ana.run('generateItinerary', { tripId: trip.id });
  assert.equal(world.pushes.length, 0);
  const latest = (await ana.run('listNotifications')).notifications[0];
  assert.equal(latest.pushStatus, 'opted_out', 'history is kept even when push is off');

  await leo.run('registerDevice', { expoToken: good, platform: 'ios' });
  const [moved] = await t.api.find('DeviceToken', { expoToken: good });
  assert.equal(moved.user.objectId, leo.id);
  const { unread } = await ana.run('markNotificationsRead', { all: true });
  assert.equal(unread, 0);
});

test('jobs: reminders and weather alerts go out once', async () => {
  const ana = await t.person('Ana');
  await ana.run('registerDevice', { expoToken: token('ana-jobs'), platform: 'ios' });
  const soon = await t.trip(ana, { startDate: day(3), endDate: day(5), title: 'Soon' });
  const now = await t.trip(ana, { startDate: day(0), endDate: day(2), title: 'Now' });
  await t.trip(ana, { startDate: day(20), endDate: day(22), title: 'Later' });
  world.pushes.length = 0;
  const mine = () => world.pushes.filter((p) => p.to === token('ana-jobs'));

  let run = await t.job('sendTripReminders');
  assert.equal(run.status, 'succeeded');
  assert.equal(mine().length, 1);
  assert.equal(mine()[0].title, 'Lisbon in 3 days');
  assert.equal(mine()[0].data.route, `/trip/${soon.id}`);
  run = await t.job('sendTripReminders');
  assert.ok(run.stats.duplicates >= 1);
  assert.equal(mine().length, 1, 'no second reminder');

  world.pushes.length = 0;
  await t.rain(day(1));
  run = await t.job('checkTripWeather');
  assert.equal(mine().length, 1);
  assert.match(mine()[0].title, /rain expected/);
  assert.equal(mine()[0].data.route, `/trip/${now.id}/weather`);
  await t.job('checkTripWeather');
  const check = await ana.run('checkWeather', { tripId: now.id });
  assert.equal(check.tomorrow.adverse[0].kind, 'rain');
  assert.equal(check.tomorrow.sent, 0);
  assert.equal(mine().length, 1, 'no second weather alert');
  assert.equal((await t.job('checkPushReceipts')).status, 'succeeded');
});

test('trip: deleting removes everything that belongs to it', async () => {
  const [ana, leo] = [await t.person('Ana'), await t.person('Leo')];
  const trip = await t.trip(ana);
  await ana.run('generateItinerary', { tripId: trip.id });
  await ana.run('generatePackingList', { tripId: trip.id });
  await ana.run('inviteTripMember', { tripId: trip.id, email: leo.email });
  await rejects(ana.run('deleteTrip', { tripId: trip.id }), 142);
  await ana.run('deleteTrip', { tripId: trip.id, confirm: true });
  const pointer = { __type: 'Pointer', className: 'Trip', objectId: trip.id };
  for (const c of ['Activity', 'ItineraryDay', 'Expense', 'PackingItem', 'TripMember', 'Notification']) assert.equal((await t.api.find(c, { trip: pointer })).length, 0, c);
  assert.equal((await t.api.find('_Role', { name: `trip_${trip.id}` })).length, 0);
  assert.equal((await leo.run('listTrips')).invitations.length, 0);
});
