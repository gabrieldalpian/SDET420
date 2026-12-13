import { describe, expect, test } from '@jest/globals';

import { CONFIRM_NEEDED, toAppError } from '@/lib/cloud';

describe('errors from the server', () => {
  test('no network counts as offline, so the saved copy is shown', () => {
    for (const e of [new TypeError('Network request failed'), new TypeError('Failed to fetch'), new Error('Load failed'), { code: 100, message: 'XMLHttpRequest failed' }]) {
      expect(toAppError(e).offline).toBe(true);
      expect(toAppError(e).message).toMatch(/No connection/);
    }
  });
  test('answers from the server are not offline', () => {
    expect(toAppError({ code: 101, message: 'Trip not found.' })).toMatchObject({ code: 101, offline: false, message: 'Trip not found.' });
    expect(toAppError({ code: CONFIRM_NEEDED, message: 'network museum' }).offline).toBe(false);
    expect(toAppError({ code: 1001, message: 'The weather service is not answering.' }).offline).toBe(false);
  });
  test('an ended session asks to sign in', () => expect(toAppError({ code: 209, message: 'Invalid session token' }).message).toMatch(/sign in again/));
});
