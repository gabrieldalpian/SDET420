import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const money = require('../../../cloud/lib/money.js');
const dates = require('../../../cloud/lib/dates.js');
const rules = require('../../../cloud/lib/weatherRules.js');
const packing = require('../../../cloud/lib/packing.js');
const geo = require('../../../cloud/lib/geo.js');

test('money: converts between currencies with different decimals', () => {
  assert.equal(money.convertMinor(10000, 'USD', 'EUR', 0.924), 9240);
  assert.equal(money.convertMinor(10000, 'USD', 'JPY', 161.35), 16135);
  assert.equal(money.convertMinor(16135, 'JPY', 'USD', 1 / 161.35), 10000);
  assert.equal(money.convertMinor(1000, 'USD', 'KWD', 0.307), 3070);
  assert.equal(money.convertMinor(123, 'EUR', 'EUR', 5), 123);
});
test('money: threshold is exact at 80 %', () => {
  assert.equal(money.reached(7999, 10000, 80), false);
  assert.equal(money.reached(8000, 10000, 80), true);
  assert.equal(money.reached(500, 0, 80), false);
});
test('money: formats and validates', () => {
  assert.equal(money.format(123456789, 'EUR'), '1,234,567.89 EUR');
  assert.equal(money.format(16135, 'JPY'), '16,135 JPY');
  assert.equal(money.isMinor(10.5), false);
  assert.equal(money.isMinor(-1), false);
});
test('dates: calendar days survive month ends, leap years and DST', () => {
  assert.equal(dates.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(dates.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(dates.diffDays('2027-03-27', '2027-03-29'), 2);
  assert.equal(dates.listDays('2027-01-30', '2027-02-02').length, 4);
  assert.equal(dates.isDay('2027-02-30'), false);
  assert.equal(dates.isDay('2027-2-3'), false);
});
test('dates: today depends on the time zone', () => {
  const now = new Date('2026-12-12T23:30:00Z');
  assert.equal(dates.todayIn('UTC', now), '2026-12-12');
  assert.equal(dates.todayIn('Asia/Tokyo', now), '2026-12-13');
  assert.equal(dates.todayIn('America/New_York', now), '2026-12-12');
});
test('weather: wet day rules', () => {
  assert.equal(rules.isWet({ code: 61, rainMm: 2, rainChance: 70 }), true);
  assert.equal(rules.isWet({ code: 61, rainMm: 0.3, rainChance: 90 }), false);
  assert.equal(rules.isWet({ code: 61, rainMm: 2, rainChance: 40 }), false);
  assert.equal(rules.isWet({ code: 63, rainMm: 6, rainChance: 40 }), true);
  assert.equal(rules.isWet({ code: 95, rainMm: 0, rainChance: 10 }), true);
});
test('weather: adverse conditions, worst first', () => {
  const day = { code: 95, rainMm: 12, rainChance: 90, maxC: 36, minC: 20, windKmh: 60 };
  assert.deepEqual(rules.findAdverse(day).map((a) => a.kind), ['storm', 'heat', 'wind']);
  assert.deepEqual(rules.findAdverse({ code: 0, rainMm: 0, rainChance: 0, maxC: 22, minC: 12, windKmh: 10 }), []);
});
test('packing: follows forecast, length and interests', () => {
  const labels = (o) => packing.suggest(o).map((i) => i.label);
  const cold = labels({ nights: 3, forecast: [{ minC: -2, maxC: 4, wet: true }] });
  assert.ok(cold.includes('Warm coat') && cold.includes('Rain jacket') && !cold.includes('Sunscreen'));
  const beach = labels({ nights: 9, interests: ['beach'], forecast: [{ minC: 22, maxC: 31, wet: false }] });
  assert.ok(beach.includes('Swimwear') && beach.includes('Sunscreen') && beach.includes('Laundry bag') && !beach.includes('Rain jacket'));
  assert.ok(labels({ nights: 2, abroad: false }).includes('Photo ID'));
  assert.equal(packing.suggest({ nights: 20 }).find((i) => i.label === 'Socks').quantity, 7);
});
test('geo: distance and travel time', () => {
  const d = geo.km({ latitude: 48.8584, longitude: 2.2945 }, { latitude: 48.8606, longitude: 2.3376 });
  assert.ok(Math.abs(d - 3.16) < 0.05, String(d));
  assert.equal(geo.travelMinutes(0.01), 0);
  assert.ok(geo.travelMinutes(1) < geo.travelMinutes(6));
});
