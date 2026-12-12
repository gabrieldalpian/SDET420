import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const planner = require('../../../cloud/lib/planner.js');
const { toMinutes } = require('../../../cloud/lib/dates.js');
const geo = require('../../../cloud/lib/geo.js');

const center = { latitude: 38.72, longitude: -9.14 };
const kinds = ['museum', 'park', 'historic', 'gallery', 'viewpoint', 'religious'];
/** 60 sights on a spiral around the centre. */
const sights = Array.from({ length: 60 }, (_, i) => {
  const category = kinds[i % kinds.length];
  return {
    id: `s${i}`, name: `Sight ${i}`, category, indoor: ['museum', 'gallery', 'religious'].includes(category),
    interests: category === 'museum' ? ['art', 'history'] : category === 'park' ? ['nature'] : ['architecture'],
    popularity: 100 - i, latitude: center.latitude + 0.0008 * i * Math.sin(i), longitude: center.longitude + 0.0008 * i * Math.cos(i),
  };
});
const dates = ['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15'];
const all = (plan) => plan.days.flatMap((d) => d.activities);

test('fills every day up to the limit and never repeats a sight', () => {
  const plan = planner.planTrip({ dates, attractions: sights, interests: ['art'], dailyLimit: 4, center });
  assert.equal(plan.days.length, 4);
  for (const d of plan.days) assert.ok(d.activities.length >= 2 && d.activities.length <= 4, `${d.date} has ${d.activities.length}`);
  const ids = all(plan).map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('no overlaps, inside the day, with travel time between stops', () => {
  const plan = planner.planTrip({ dates, attractions: sights, dailyLimit: 6, center, dayStart: '09:00', dayEnd: '19:00' });
  for (const d of plan.days) {
    assert.equal(planner.findOverlap(d.activities.map((a) => ({ ...a, title: a.name }))), null);
    d.activities.forEach((a, i) => {
      assert.ok(toMinutes(a.startTime) >= 540 && toMinutes(a.startTime) + a.duration <= 1140);
      if (i) assert.ok(toMinutes(a.startTime) >= toMinutes(d.activities[i - 1].startTime) + d.activities[i - 1].duration + a.travelMinutes);
    });
  }
});

test('interests change what is chosen', () => {
  const share = (interest, category) => {
    const list = all(planner.planTrip({ dates, attractions: sights, interests: [interest], dailyLimit: 3, center }));
    return list.filter((a) => a.category === category).length / list.length;
  };
  assert.ok(share('nature', 'park') > share('art', 'park'));
  assert.ok(share('art', 'museum') > share('nature', 'museum'));
});

test('rainy days get indoor stops; unknown days are marked as unknown', () => {
  const plan = planner.planTrip({ dates, attractions: sights, interests: ['nature'], dailyLimit: 3, center, forecast: { '2027-01-13': { wet: true }, '2027-01-14': { wet: false } } });
  const share = (d) => d.activities.filter((a) => a.indoor).length / d.activities.length;
  const wet = plan.days[1];
  assert.ok(share(wet) >= 0.66, `indoor share on the wet day is ${share(wet)}`);
  assert.equal(wet.wet, true);
  assert.equal(plan.days[0].wet, null);
});

test('days group nearby sights', () => {
  const towns = [[0, 0], [0.06, 0], [0, 0.08]].flatMap(([a, b], t) => [0, 1, 2].map((i) => ({
    id: `${t}-${i}`, name: `T${t} ${i}`, category: 'landmark', interests: [], popularity: 10, indoor: false,
    latitude: center.latitude + a + i * 0.002, longitude: center.longitude + b + i * 0.002,
  })));
  const plan = planner.planTrip({ dates: dates.slice(0, 3), attractions: towns, dailyLimit: 3, center });
  for (const d of plan.days) assert.equal(new Set(d.activities.map((a) => a.id[0])).size, 1);
});

test('plans around activities a person added', () => {
  const fixed = { '2027-01-12': [{ title: 'Lunch with Ana', startTime: '12:00', duration: 120, latitude: center.latitude, longitude: center.longitude }] };
  const plan = planner.planTrip({ dates: dates.slice(0, 1), attractions: sights, dailyLimit: 4, center, fixed });
  const day = plan.days[0].activities;
  assert.ok(day.length > 0 && day.length <= 3);
  assert.equal(planner.findOverlap([...fixed['2027-01-12'], ...day.map((a) => ({ ...a, title: a.name }))]), null);
});

test('a kept sight is not planned a second time', () => {
  const fixed = { '2027-01-12': [{ title: 'Sight 0', attractionId: 's0', startTime: '10:00', duration: 60 }] };
  const plan = planner.planTrip({ dates, attractions: sights, dailyLimit: 4, center, fixed });
  assert.ok(!all(plan).some((a) => a.id === 's0'));
});

test('few sights are spread over the days; none gives an empty plan', () => {
  const plan = planner.planTrip({ dates, attractions: sights.slice(0, 4), dailyLimit: 4, center });
  assert.deepEqual(plan.days.map((d) => d.activities.length), [1, 1, 1, 1]);
  assert.equal(planner.planTrip({ dates, attractions: [], dailyLimit: 4, center }).planned, 0);
});

test('orderStops never makes the route longer than the given one', () => {
  const some = sights.slice(10, 18).filter((s) => s.category !== 'theatre');
  assert.ok(geo.pathKm(planner.orderStops(some)) <= geo.pathKm(some) + 1e-9);
});

test('findOverlap ignores stops that only touch', () => {
  assert.equal(planner.findOverlap([{ startTime: '09:00', duration: 60 }, { startTime: '10:00', duration: 30 }]), null);
  assert.ok(planner.findOverlap([{ startTime: '09:00', duration: 61 }, { startTime: '10:00', duration: 30 }]));
});
