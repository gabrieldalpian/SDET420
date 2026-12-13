import { describe, expect, jest, test } from '@jest/globals';

import { routeFrom } from '@/lib/push';

jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn(), AndroidImportance: { HIGH: 6 } }));
jest.mock('@/lib/cloud', () => ({ callCloud: jest.fn() }));

const tap = (route: unknown) => ({ notification: { request: { content: { data: { route } } } } }) as never;
describe('opening a screen from a push message', () => {
  test('accepts the screens of the app', () => {
    expect(routeFrom(tap('/trip/aB3xY9/budget'))).toBe('/trip/aB3xY9/budget');
    expect(routeFrom(tap('/alerts'))).toBe('/alerts');
  });
  test('ignores anything else', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/trip/../x', 'trip/1', 42, undefined]) expect(routeFrom(tap(bad))).toBeNull();
    expect(routeFrom(null)).toBeNull();
  });
});
