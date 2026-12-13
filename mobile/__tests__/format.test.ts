import { describe, expect, test } from '@jest/globals';

import { ago, countdown, dayRange, distance, duration, endTime, money, moneyInput, parseMoney, temp } from '@/lib/format';
import { checkEmail, checkPassword } from '@/lib/validate';

describe('money', () => {
  test('shows minor units with the decimals of the currency', () => {
    expect(money(123450, 'EUR')).toBe('1,234.50 EUR');
    expect(money(1500, 'JPY')).toBe('1,500 JPY');
    expect(money(1500, 'KWD')).toBe('1.500 KWD');
    expect(money(-999, 'USD')).toBe('−9.99 USD');
    expect(money(123450, 'EUR', { short: true })).toBe('1,235 EUR');
  });
  test('reads both decimal styles', () => {
    expect(parseMoney('12', 'EUR')).toBe(1200);
    expect(parseMoney('12.5', 'EUR')).toBe(1250);
    expect(parseMoney('12,50', 'EUR')).toBe(1250);
    expect(parseMoney('1,234.50', 'USD')).toBe(123450);
    expect(parseMoney('1.234,50', 'EUR')).toBe(123450);
    expect(parseMoney('1,234', 'USD')).toBe(123400);
    expect(parseMoney('1500', 'JPY')).toBe(1500);
  });
  test('refuses what it cannot read exactly', () => {
    for (const bad of ['', 'abc', '-5', '1.2.3', '12.345', '1e5']) expect(parseMoney(bad, 'EUR')).toBeNull();
    expect(parseMoney('10.5', 'JPY')).toBeNull();
  });
  test('a saved amount survives a round trip through the edit form', () => {
    for (const [minor, currency] of [[1, 'EUR'], [99999, 'USD'], [1500, 'JPY'], [1234, 'KWD']] as const) expect(parseMoney(moneyInput(minor, currency), currency)).toBe(minor);
  });
});
describe('dates and times', () => {
  test('day ranges', () => {
    expect(dayRange('2027-01-12', '2027-01-15')).toBe('12–15 Jan');
    expect(dayRange('2027-01-30', '2027-02-02')).toBe('30 Jan – 2 Feb');
    expect(dayRange('2026-12-30', '2027-01-02')).toBe('30 Dec 2026 – 2 Jan 2027');
  });
  test('countdown', () => {
    const base = { today: '2026-12-12', endDate: '2026-12-15' };
    expect(countdown({ ...base, status: 'upcoming', daysUntil: 1 })).toEqual({ value: '1', unit: 'day' });
    expect(countdown({ ...base, status: 'active', daysUntil: 0 })).toEqual({ value: 'Now', unit: '4 days left' });
  });
  test('durations and end times', () => {
    expect(duration(90)).toBe('1 h 30 min');
    expect(endTime('09:45', 90)).toBe('11:15');
    expect(endTime('23:30', 60)).toBe('00:30');
  });
  test('age of data', () => {
    const now = new Date(2026, 11, 12, 15, 0).getTime();
    expect(ago(now - 20000, now)).toBe('just now');
    expect(ago(now - 12 * 60000, now)).toBe('12 min ago');
    expect(ago(now - 3 * 3600000, now)).toBe('12:00 PM');
    expect(ago(now - 24 * 3600000, now)).toBe('yesterday, 3:00 PM');
  });
});
test('units', () => {
  expect(temp(20, 'metric')).toBe('20°');
  expect(temp(20, 'imperial')).toBe('68°');
  expect(distance(0.4, 'metric')).toBe('400 m');
  expect(distance(8, 'imperial')).toBe('5.0 mi');
});
test('sign-in fields', () => {
  expect(checkEmail('ana@example.com')).toBeNull();
  expect(checkEmail('ana@example')).not.toBeNull();
  expect(checkPassword('1234567')).not.toBeNull();
});
